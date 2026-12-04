/* Algumas ideias e mecânicas foram implementadas com recurso ao gemini, de modo a automatizar e acelerar o processo de desenvolvimento. 
O agente não gerou, no entanto, as ideias, estrutura e escolhas de design que definem este projeto nem nenhum dos assets ou elementos artísticos presentes. */
// Sistema de locomoção por teletransporte
(function () {
    const CONFIG = {
        maxDistance: 8.5,
        maxHeightUp: 2.6,
        minNormalY: 0.72,
        velocity: 13.0,
        gravity: -10.5,
        steps: 28,
        dt: 0.055,
        arcDots: 20,
        snapTurnDeg: 35,
        clearanceHeight: 1.55,
        startPos: new THREE.Vector3(-54.8, 0, 0)
    };

    const AudioFX = {
        ctx: null,
        playTone: function (type, startFreq, endFreq, peakGain, dur) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            if (!this.ctx) this.ctx = new AudioCtx();
            if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});

            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(startFreq, now);
            osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
            gain.gain.setValueAtTime(peakGain, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + dur + 0.01);
        }
    };

    function makeEl(tag, attrs, parent) {
        const el = document.createElement(tag);
        Object.keys(attrs).forEach(function (k) {
            el.setAttribute(k, attrs[k]);
        });
        if (parent) parent.appendChild(el);
        return el;
    }

    AFRAME.registerComponent('teleport-system', {
        schema: {
            rig: { type: 'selector', default: '#rig' },
            camera: { type: 'selector', default: '#camera' },
            leftController: { type: 'selector', default: '#leftController' },
            rightController: { type: 'selector', default: '#rightController' },
            leftHand: { type: 'selector', default: '#leftHand' }
        },

        init: function () {
            this.raycaster = new THREE.Raycaster();
            this.collisionMeshes = [];
            this.meshNeedsRefresh = true;

            this.isAiming = false;
            this.aimSource = null;
            this.activeVrHand = 'right';
            this.handAimingActive = false;
            this.handStates = {
                left: { aiming: false, lastValidPoint: null, cooldownUntil: 0, turnArmed: true, lastTurnTime: 0 },
                right: { aiming: false, lastValidPoint: null, cooldownUntil: 0, turnArmed: true, lastTurnTime: 0 }
            };
            this.desktopArcHeld = false;
            this.mouseNDC = new THREE.Vector2(0, 0);
            this.hasMouseMoved = false;
            this.mouseDownPos = null;
            this.hoveringClickable = false;

            this.lastSnapTime = 0;
            this.currentResult = null;
            this.isTeleporting = false;

            this._origin = new THREE.Vector3();
            this._dir = new THREE.Vector3();
            this._p0 = new THREE.Vector3();
            this._p1 = new THREE.Vector3();
            this._segDir = new THREE.Vector3();
            this._normal = new THREE.Vector3();
            this._up = new THREE.Vector3(0, 1, 0);
            this._quat = new THREE.Quaternion();
            this._rigPos = new THREE.Vector3();
            this._camPos = new THREE.Vector3();
            this._rigQuat = new THREE.Quaternion();
            this._jointQuat = new THREE.Quaternion();
            this._camRight = new THREE.Vector3();
            this._thumbVec = new THREE.Vector3();

            this._createVisuals();
            this._bindEvents();
        },

        _createVisuals: function () {
            const scene = this.el.sceneEl;

            this.arcContainer = makeEl('a-entity', { id: 'teleport-arc', visible: 'false' }, scene);
            this.arcDots = [];
            for (let i = 0; i < CONFIG.arcDots; i++) {
                const t = i / (CONFIG.arcDots - 1);
                this.arcDots.push(makeEl('a-sphere', {
                    radius: (0.032 * (1 - t * 0.35)).toFixed(4),
                    material: 'shader: flat; color: #c775de; transparent: true; opacity: 0.9'
                }, this.arcContainer));
            }

            this.reticle = makeEl('a-entity', { id: 'teleport-reticle', visible: 'false' }, scene);
            this.outerRing = makeEl('a-ring', {
                'radius-inner': '0.38', 'radius-outer': '0.48', rotation: '-90 0 0',
                material: 'shader: flat; side: double; color: #339a07; transparent: true; opacity: 0.95'
            }, this.reticle);
            this.innerRing = makeEl('a-ring', {
                'radius-inner': '0.16', 'radius-outer': '0.23', rotation: '-90 0 0', position: '0 0.01 0',
                material: 'shader: flat; side: double; color: #b3ff2e; transparent: true; opacity: 0.9'
            }, this.reticle);
            this.beam = makeEl('a-cylinder', {
                radius: '0.38', height: '0.55', 'open-ended': 'true', position: '0 0.275 0',
                material: 'shader: flat; side: double; color: #059f1f; transparent: true; opacity: 0.22; depthWrite: false'
            }, this.reticle);

            this.invalidCross = makeEl('a-entity', { visible: 'false', position: '0 0.03 0' }, this.reticle);
            [45, -45].forEach(function (rotY) {
                makeEl('a-box', {
                    width: '0.52', height: '0.02', depth: '0.07', rotation: `0 ${rotY} 0`,
                    material: 'shader: flat; color: #ff3b5c'
                }, this.invalidCross);
            }.bind(this));

            this.reticleBadge = makeEl('a-text', {
                value: '', align: 'center', position: '0 0.78 0', scale: '0.65 0.65 0.65', visible: 'false'
            }, this.reticle);

            this.fadeEl = makeEl('div', { id: 'teleport-fade-overlay' }, document.body);
        },

        _bindEvents: function () {
            const self = this;
            const scene = this.el.sceneEl;

            scene.addEventListener('exit-vr', function () {
                if (self.reticleBadge) self.reticleBadge.setAttribute('visible', 'false');
            });
            scene.addEventListener('loaded', function () {
                self.meshNeedsRefresh = true;
            });

            this._bindController(this.data.leftController, 'left');
            this._bindController(this.data.rightController, 'right');

            scene.addEventListener('mouseenter', function (evt) {
                if (evt.target && evt.target.classList && evt.target.classList.contains('clickable')) {
                    self.hoveringClickable = true;
                }
            });
            scene.addEventListener('mouseleave', function (evt) {
                if (evt.target && evt.target.classList && evt.target.classList.contains('clickable')) {
                    self.hoveringClickable = false;
                }
            });

            window.addEventListener('mousemove', function (e) {
                self.mouseNDC.set(
                    (e.clientX / window.innerWidth) * 2 - 1,
                    -(e.clientY / window.innerHeight) * 2 + 1
                );
                self.hasMouseMoved = true;
            });

            window.addEventListener('mousedown', function (e) {
                if (scene.is('vr-mode') || (e.target.closest && e.target.closest('#vr-hud'))) return;
                if (e.button === 0) {
                    self.mouseDownPos = { x: e.clientX, y: e.clientY, time: performance.now() };
                } else if (e.button === 2) {
                    self._setDesktopArc(true);
                }
            });

            window.addEventListener('mouseup', function (e) {
                if (scene.is('vr-mode')) return;
                if (e.button === 2 && self.desktopArcHeld) {
                    self._releaseDesktopArc();
                    return;
                }
                if (e.button === 0 && self.mouseDownPos) {
                    const dist = Math.hypot(e.clientX - self.mouseDownPos.x, e.clientY - self.mouseDownPos.y);
                    const elapsed = performance.now() - self.mouseDownPos.time;
                    self.mouseDownPos = null;
                    if (dist < 6 && elapsed < 350 && !self.hoveringClickable) {
                        if (e.target.closest && e.target.closest('#vr-hud')) return;
                        self._evaluateDesktopAim(false);
                        self._commitTeleport();
                    }
                }
            });

            window.addEventListener('contextmenu', function (e) {
                if (!scene.is('vr-mode') && e.target && e.target.tagName === 'CANVAS') {
                    e.preventDefault();
                }
            });

            window.addEventListener('keydown', function (e) {
                if (scene.is('vr-mode')) return;
                if (e.code === 'Space' && !e.repeat) {
                    e.preventDefault();
                    self._setDesktopArc(true);
                } else if (e.code === 'KeyQ') {
                    self._snapTurn(CONFIG.snapTurnDeg);
                } else if (e.code === 'KeyE') {
                    self._snapTurn(-CONFIG.snapTurnDeg);
                } else if (e.code === 'KeyR') {
                    self.teleportRigTo(CONFIG.startPos);
                }
            });

            window.addEventListener('keyup', function (e) {
                if (e.code === 'Space' && self.desktopArcHeld) {
                    self._releaseDesktopArc();
                }
            });
        },

        _setDesktopArc: function (active) {
            this.desktopArcHeld = active;
            this.isAiming = active;
            this.aimSource = active ? 'desktop-arc' : null;
        },

        _releaseDesktopArc: function () {
            this._commitTeleport();
            this._setDesktopArc(false);
        },

        _bindController: function (ctrlEl, side) {
            if (!ctrlEl) return;
            const self = this;

            ctrlEl.addEventListener('triggerdown', function () {
                self.activeVrHand = side;
                const rc = ctrlEl.components && ctrlEl.components.raycaster;
                if (rc && rc.intersectedEls && rc.intersectedEls.length > 0) return;
                self._evaluateControllerAim(ctrlEl);
                self._commitTeleport();
            });

            ctrlEl.addEventListener('thumbstickmoved', function (evt) {
                const x = evt.detail.x;
                const y = evt.detail.y;

                if (y < -0.5) {
                    self.activeVrHand = side;
                    self.isAiming = true;
                    self.aimSource = side;
                } else if (self.isAiming && self.aimSource === side && y > -0.25) {
                    self._commitTeleport();
                    self.isAiming = false;
                    self.aimSource = null;
                }

                if (side === 'right' && Math.abs(x) > 0.68 && Math.abs(y) < 0.45) {
                    const now = performance.now();
                    if (now - self.lastSnapTime > 360) {
                        self.lastSnapTime = now;
                        self._snapTurn(x > 0 ? -CONFIG.snapTurnDeg : CONFIG.snapTurnDeg);
                    }
                }
            });

            ['grip', 'abutton', 'xbutton'].forEach(function (btn) {
                ctrlEl.addEventListener(btn + 'down', function () {
                    self.activeVrHand = side;
                    self.isAiming = true;
                    self.aimSource = side;
                });
                ctrlEl.addEventListener(btn + 'up', function () {
                    if (self.isAiming && self.aimSource === side) {
                        self._commitTeleport();
                        self.isAiming = false;
                        self.aimSource = null;
                    }
                });
            });
        },

        _refreshCollisionMeshes: function () {
            this.collisionMeshes = [];
            const seen = new Set();
            const els = this.el.sceneEl.querySelectorAll('.teleportable, .teleport-blocker');
            for (let i = 0; i < els.length; i++) {
                const el = els[i];
                if (!el.object3D) continue;
                el.object3D.traverse(function (node) {
                    if (node.isMesh && !seen.has(node)) {
                        seen.add(node);
                        node.userData.teleportEl = el;
                        this.collisionMeshes.push(node);
                    }
                }.bind(this));
            }
            this.meshNeedsRefresh = false;
        },

        _getHitType: function (el) {
            let cur = el;
            while (cur && cur !== this.el.sceneEl) {
                if (cur.classList) {
                    if (cur.classList.contains('teleport-blocker')) return 'blocker';
                    if (cur.classList.contains('teleportable')) return 'teleportable';
                }
                cur = cur.parentElement;
            }
            return 'other';
        },

        _firstActiveHit: function (intersects) {
            for (let i = 0; i < intersects.length; i++) {
                const el = intersects[i].object.userData.teleportEl;
                if (!el || el.getAttribute('data-active') !== 'false') {
                    return intersects[i];
                }
            }
            return null;
        },

        _validateHit: function (hit, points) {
            if (!hit) return { valid: false, hasHit: false, points: points };

            const worldNormal = this._normal.copy(hit.face.normal)
                .applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld))
                .normalize();

            const hitType = this._getHitType(hit.object.userData.teleportEl);
            this.data.rig.object3D.getWorldPosition(this._rigPos);
            const horizDist = Math.hypot(hit.point.x - this._rigPos.x, hit.point.z - this._rigPos.z);
            const heightDelta = hit.point.y - this._rigPos.y;

            let valid = hitType === 'teleportable' &&
                worldNormal.y >= CONFIG.minNormalY &&
                horizDist <= CONFIG.maxDistance &&
                heightDelta <= CONFIG.maxHeightUp;

            if (valid) {
                // Verifica espaço livre acima do ponto de aterragem
                this.raycaster.set(new THREE.Vector3(hit.point.x, hit.point.y + 0.25, hit.point.z), this._up);
                this.raycaster.near = 0;
                this.raycaster.far = CONFIG.clearanceHeight;
                if (this._firstActiveHit(this.raycaster.intersectObjects(this.collisionMeshes, false))) {
                    valid = false;
                }
            }

            return {
                valid: valid,
                hasHit: true,
                point: hit.point.clone(),
                normal: worldNormal.clone(),
                points: points
            };
        },

        _raycastStraight: function (origin, dir) {
            if (this.meshNeedsRefresh) this._refreshCollisionMeshes();

            const normDir = dir.clone().normalize();
            this.raycaster.set(origin, normDir);
            this.raycaster.near = 0.05;
            this.raycaster.far = 20;

            const hit = this._firstActiveHit(this.raycaster.intersectObjects(this.collisionMeshes, false));
            const endPoint = hit
                ? hit.point.clone()
                : origin.clone().addScaledVector(normDir, 12);

            return this._validateHit(hit, [origin.clone(), endPoint]);
        },

        _raycastParabola: function (origin, dir) {
            if (this.meshNeedsRefresh) this._refreshCollisionMeshes();

            const points = [origin.clone()];
            const p0 = this._p0.copy(origin);
            const v0 = dir.clone().normalize().multiplyScalar(CONFIG.velocity);
            let hit = null;

            for (let i = 1; i <= CONFIG.steps; i++) {
                const t = i * CONFIG.dt;
                const p1 = this._p1.set(
                    origin.x + v0.x * t,
                    origin.y + v0.y * t + 0.5 * CONFIG.gravity * t * t,
                    origin.z + v0.z * t
                );

                const segVec = this._segDir.copy(p1).sub(p0);
                const segLen = segVec.length();
                if (segLen > 0.0001) {
                    this.raycaster.set(p0, segVec.divideScalar(segLen));
                    this.raycaster.near = 0;
                    this.raycaster.far = segLen;
                    hit = this._firstActiveHit(this.raycaster.intersectObjects(this.collisionMeshes, false));
                    if (hit) {
                        points.push(hit.point.clone());
                        break;
                    }
                }

                points.push(p1.clone());
                p0.copy(p1);
                if (p1.y < -6) break;
            }

            return this._validateHit(hit, points);
        },

        // Usa a origem e direção exatas do raio laser do comando (laser-controls)
        _evaluateControllerAim: function (ctrlEl) {
            if (!ctrlEl || !ctrlEl.object3D) return;
            ctrlEl.object3D.updateMatrixWorld(true);

            const rc = ctrlEl.components && ctrlEl.components.raycaster;
            if (rc && rc.raycaster) {
                if (typeof rc.updateOriginDirection === 'function') {
                    rc.updateOriginDirection();
                }
                this._origin.copy(rc.raycaster.ray.origin);
                this._dir.copy(rc.raycaster.ray.direction).normalize();
            } else {
                ctrlEl.object3D.getWorldPosition(this._origin);
                this._dir.set(0, 0, -1)
                    .applyQuaternion(ctrlEl.object3D.getWorldQuaternion(this._quat))
                    .normalize();
            }

            this.currentResult = this._raycastStraight(this._origin, this._dir);
        },

        _evaluateDesktopAim: function (showArc) {
            const camEl = this.data.camera;
            const camera = camEl && camEl.getObject3D('camera');
            if (!camera) return;

            if (this.meshNeedsRefresh) this._refreshCollisionMeshes();

            this.raycaster.setFromCamera(this.mouseNDC, camera);
            const mouseOrigin = this.raycaster.ray.origin.clone();
            const mouseDir = this.raycaster.ray.direction.clone().normalize();

            camEl.object3D.getWorldPosition(this._camPos);
            const camQuat = camEl.object3D.getWorldQuaternion(this._quat);
            const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(camQuat);
            const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(camQuat);

            this._origin.copy(this._camPos)
                .addScaledVector(rightVec, 0.22)
                .addScaledVector(upVec, -0.32);

            if (showArc) {
                this._dir.copy(mouseOrigin.addScaledVector(mouseDir, 8.0)).sub(this._origin).normalize();
            } else {
                this.raycaster.near = 0.2;
                this.raycaster.far = 35;
                const directHit = this._firstActiveHit(this.raycaster.intersectObjects(this.collisionMeshes, false));
                if (directHit) {
                    const aimPoint = directHit.point.clone();
                    const tEst = aimPoint.distanceTo(this._origin) / CONFIG.velocity;
                    aimPoint.y += 0.5 * Math.abs(CONFIG.gravity) * tEst * tEst;
                    this._dir.copy(aimPoint).sub(this._origin).normalize();
                } else {
                    this._dir.copy(mouseOrigin.addScaledVector(mouseDir, 9.0)).sub(this._origin).normalize();
                }
            }

            this.currentResult = this._raycastParabola(this._origin, this._dir);
            this._renderVisuals(this.currentResult, showArc);
        },

        _hideAim: function () {
            this.arcContainer.setAttribute('visible', 'false');
            this.reticle.setAttribute('visible', 'false');
            if (this.reticleBadge) this.reticleBadge.setAttribute('visible', 'false');
        },

        _renderVisuals: function (result, showArc) {
            const inVR = this.el.sceneEl.is('vr-mode');

            if (!result) {
                this._hideAim();
                return;
            }

            const color = result.valid ? '#5cba34' : '#c90828';
            const innerColor = result.valid ? '#c5ff67' : '#ff6b81';

            if (showArc && result.points && result.points.length > 1) {
                this.arcContainer.setAttribute('visible', 'true');
                const pts = result.points;
                for (let i = 0; i < this.arcDots.length; i++) {
                    const idxF = (i / (this.arcDots.length - 1)) * (pts.length - 1);
                    const i0 = Math.floor(idxF);
                    const i1 = Math.min(pts.length - 1, i0 + 1);
                    const p = pts[i0].clone().lerp(pts[i1], idxF - i0);
                    this.arcDots[i].setAttribute('position', `${p.x} ${p.y} ${p.z}`);
                    this.arcDots[i].setAttribute('material', 'color', color);
                }
            } else {
                this.arcContainer.setAttribute('visible', 'false');
            }

            if (result.hasHit) {
                this.reticle.setAttribute('visible', 'true');
                const p = result.point;
                const n = result.normal;
                this.reticle.object3D.position.set(p.x + n.x * 0.02, p.y + n.y * 0.02, p.z + n.z * 0.02);
                this.reticle.object3D.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(this._up, n));

                this.outerRing.setAttribute('material', 'color', color);
                this.innerRing.setAttribute('material', 'color', innerColor);
                this.beam.setAttribute('visible', result.valid ? 'true' : 'false');
                this.beam.setAttribute('material', 'color', color);
                this.invalidCross.setAttribute('visible', result.valid ? 'false' : 'true');

                if (result.valid) {
                    const pulse = 1 + 0.08 * Math.sin(performance.now() * 0.008);
                    this.innerRing.setAttribute('scale', `${pulse} ${pulse} 1`);
                    const hint = inVR
                        ? (this.handAimingActive ? 'Fechar polegar: Teletransportar' : 'Trigger: Teletransportar')
                        : (this.desktopArcHeld ? 'Largar tecla: Teletransportar' : 'Clique Esquerdo: Teletransportar');
                    this.reticleBadge.setAttribute('visible', 'true');
                    this.reticleBadge.setAttribute('value', hint);
                    this.reticleBadge.setAttribute('color', innerColor);
                    if (this.data.camera && this.data.camera.object3D) {
                        this.data.camera.object3D.getWorldPosition(this._camPos);
                        this.reticleBadge.object3D.lookAt(this._camPos);
                    }
                } else {
                    this.reticleBadge.setAttribute('visible', 'false');
                }
            } else {
                this.reticle.setAttribute('visible', 'false');
                this.reticleBadge.setAttribute('visible', 'false');
            }
        },

        _commitTeleport: function () {
            if (this.isTeleporting) return;
            if (!this.currentResult || !this.currentResult.valid || !this.currentResult.hasHit) {
                if (this.currentResult && this.currentResult.hasHit && !this.currentResult.valid) {
                    AudioFX.playTone('triangle', 170, 110, 0.1, 0.13);
                }
                return;
            }
            this.teleportRigTo(this.currentResult.point);
        },

        teleportRigTo: function (targetPoint) {
            const self = this;
            const rig = this.data.rig;
            if (!rig) return;

            this.isTeleporting = true;
            AudioFX.playTone('sine', 260, 620, 0.12, 0.14);
            this.fadeEl.style.opacity = '0.85';

            setTimeout(function () {
                rig.setAttribute('position', `${targetPoint.x.toFixed(3)} ${targetPoint.y.toFixed(3)} ${targetPoint.z.toFixed(3)}`);
                setTimeout(function () {
                    self.fadeEl.style.opacity = '0';
                    self.isTeleporting = false;
                }, 45);
            }, 85);
        },

        _snapTurn: function (degrees) {
            const rig = this.data.rig;
            if (!rig) return;
            const rot = rig.getAttribute('rotation') || { x: 0, y: 0, z: 0 };
            rig.setAttribute('rotation', `${rot.x} ${rot.y + degrees} ${rot.z}`);
        },

        _getJointWorldPos: function (frame, refSpace, hand, name, rigMatrix) {
            const joint = hand.get(name);
            if (!joint) return null;
            const pose = frame.getJointPose(joint, refSpace);
            if (!pose) return null;
            const p = pose.transform.position;
            return new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(rigMatrix);
        },

        // Deteta o gesto estilo Meta Quest Loft (👍 para apontar, fechar polegar para teletransportar, inclinar polegar para rodar)
        _updateHandTrackingLoft: function () {
            const scene = this.el.sceneEl;
            const xr = scene.renderer && scene.renderer.xr;
            const session = xr && xr.getSession();
            const frame = scene.frame;
            const refSpace = xr && xr.getReferenceSpace();
            if (!session || !frame || !refSpace) return false;

            const handSources = [];
            for (const src of session.inputSources) {
                if (src.hand) handSources.push(src);
            }
            if (handSources.length === 0) {
                this.handAimingActive = false;
                return false;
            }

            const rigObj = this.data.rig.object3D;
            rigObj.updateMatrixWorld();
            const rigMatrix = rigObj.matrixWorld;
            rigObj.getWorldQuaternion(this._rigQuat);

            // Direita horizontal da câmara para o Snap Turn lateral com o polegar
            this.data.camera.object3D.getWorldQuaternion(this._quat);
            this._camRight.set(1, 0, 0).applyQuaternion(this._quat);
            this._camRight.y = 0;
            if (this._camRight.lengthSq() > 0.0001) this._camRight.normalize();

            const now = performance.now();
            let activeHandAim = false;

            for (let i = 0; i < handSources.length; i++) {
                const src = handSources[i];
                const side = src.handedness === 'left' ? 'left' : 'right';
                const state = this.handStates[side];
                const hand = src.hand;

                const wrist = this._getJointWorldPos(frame, refSpace, hand, 'wrist', rigMatrix);
                const palm = this._getJointWorldPos(frame, refSpace, hand, 'middle-finger-metacarpal', rigMatrix);
                const thumbMeta = this._getJointWorldPos(frame, refSpace, hand, 'thumb-metacarpal', rigMatrix);
                const thumbTip = this._getJointWorldPos(frame, refSpace, hand, 'thumb-tip', rigMatrix);
                const indexProx = this._getJointWorldPos(frame, refSpace, hand, 'index-finger-phalanx-proximal', rigMatrix);
                const indexTip = this._getJointWorldPos(frame, refSpace, hand, 'index-finger-tip', rigMatrix);
                const middleProx = this._getJointWorldPos(frame, refSpace, hand, 'middle-finger-phalanx-proximal', rigMatrix);
                const middleTip = this._getJointWorldPos(frame, refSpace, hand, 'middle-finger-tip', rigMatrix);
                const ringProx = this._getJointWorldPos(frame, refSpace, hand, 'ring-finger-phalanx-proximal', rigMatrix);
                const ringTip = this._getJointWorldPos(frame, refSpace, hand, 'ring-finger-tip', rigMatrix);
                const pinkyProx = this._getJointWorldPos(frame, refSpace, hand, 'pinky-finger-phalanx-proximal', rigMatrix);
                const pinkyTip = this._getJointWorldPos(frame, refSpace, hand, 'pinky-finger-tip', rigMatrix);

                if (!wrist || !palm || !thumbMeta || !thumbTip || !indexProx || !indexTip ||
                    !middleProx || !middleTip || !ringProx || !ringTip || !pinkyProx || !pinkyTip) {
                    continue;
                }

                const isCurled = function (tip, prox, extraMargin) {
                    return tip.distanceTo(wrist) < prox.distanceTo(wrist) + (extraMargin || 0.035) ||
                        tip.distanceTo(palm) < 0.085;
                };

                const fistClosed = indexTip.distanceTo(palm) < 0.105 &&
                    isCurled(middleTip, middleProx) &&
                    isCurled(ringTip, ringProx) &&
                    isCurled(pinkyTip, pinkyProx);

                const thumbDist = thumbTip.distanceTo(indexProx);
                this._thumbVec.copy(thumbTip).sub(thumbMeta).normalize();
                const thumbUp = this._thumbVec.y > 0.28;
                const thumbExtended = thumbDist > 0.068 && thumbUp;
                const thumbClosed = (thumbDist < 0.050 && this._thumbVec.y < 0.24) ||
                    thumbTip.distanceTo(palm) < 0.064;

                if (!state.aiming) {
                    if (now >= state.cooldownUntil && fistClosed && thumbExtended) {
                        state.aiming = true;
                        state.lastValidPoint = null;
                    }
                } else {
                    if (!fistClosed) {
                        // Abrir a mão cancela a mira sem teletransportar
                        state.aiming = false;
                        state.lastValidPoint = null;
                        continue;
                    }

                    if (thumbClosed) {
                        // Fechar o polegar na pose 👍 dispara o teletransporte para o local apontado
                        const target = state.lastValidPoint || (this.currentResult && this.currentResult.valid ? this.currentResult.point : null);
                        if (target) {
                            this.teleportRigTo(target);
                        } else {
                            AudioFX.playTone('triangle', 170, 110, 0.1, 0.13);
                        }
                        state.aiming = false;
                        state.lastValidPoint = null;
                        state.cooldownUntil = now + 450;
                        continue;
                    }

                    // Snap Turn ao inclinar o polegar para a esquerda ou para a direita
                    const sideDot = this._thumbVec.dot(this._camRight);
                    if (Math.abs(sideDot) < 0.28) {
                        state.turnArmed = true;
                    } else if (this._thumbVec.y > 0.15 && Math.abs(sideDot) > 0.48 &&
                        (state.turnArmed || now - state.lastTurnTime > 550)) {
                        this._snapTurn(sideDot < 0 ? CONFIG.snapTurnDeg : -CONFIG.snapTurnDeg);
                        state.turnArmed = false;
                        state.lastTurnTime = now;
                    }

                    // Calcula a mira parabólica a partir da frente do punho em 👍
                    const aimJoint = hand.get('middle-finger-metacarpal') || hand.get('wrist');
                    const aimPose = aimJoint && frame.getJointPose(aimJoint, refSpace);
                    if (aimPose) {
                        const q = aimPose.transform.orientation;
                        this._jointQuat.set(q.x, q.y, q.z, q.w).premultiply(this._rigQuat);
                        this._origin.copy(indexProx);
                        this._dir.set(0, 0, -1).applyQuaternion(this._jointQuat).normalize();

                        this.currentResult = this._raycastParabola(this._origin, this._dir);
                        if (this.currentResult && this.currentResult.valid) {
                            state.lastValidPoint = this.currentResult.point.clone();
                        }
                        activeHandAim = true;
                        break;
                    }
                }
            }

            this.handAimingActive = activeHandAim;
            if (activeHandAim) {
                this._renderVisuals(this.currentResult, true);
            } else {
                this._hideAim();
                this.currentResult = null;
            }
            return true;
        },

        tick: function () {
            const inVR = this.el.sceneEl.is('vr-mode');

            if (inVR) {
                if (this._updateHandTrackingLoft()) {
                    return;
                }

                let ctrlEl = this.activeVrHand === 'left'
                    ? this.data.leftController
                    : (this.data.rightController || this.data.leftController);

                if (this.isAiming) {
                    if (this.aimSource === 'left') ctrlEl = this.data.leftController;
                    else if (this.aimSource === 'right') ctrlEl = this.data.rightController;
                }

                const rc = ctrlEl && ctrlEl.components && ctrlEl.components.raycaster;
                if (!this.isAiming && rc && rc.intersectedEls && rc.intersectedEls.length > 0) {
                    this._hideAim();
                    return;
                }

                this._evaluateControllerAim(ctrlEl);
                this._renderVisuals(this.currentResult, true);
                return;
            }

            if (this.hoveringClickable && !this.desktopArcHeld) {
                this._hideAim();
                this.currentResult = null;
                return;
            }

            if (this.desktopArcHeld || this.hasMouseMoved) {
                this._evaluateDesktopAim(this.desktopArcHeld);
            }
        }
    });
})();
