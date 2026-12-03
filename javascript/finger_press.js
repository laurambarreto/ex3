/* Algumas ideias e mecânicas foram implementadas com recurso ao gemini, de modo a automatizar e acelerar o processo de desenvolvimento. 
O agente não gerou, no entanto, as ideias, estrutura e escolhas de design que definem este projeto nem nenhum dos assets ou elementos artísticos presentes. */
// Deteta o toque direto dos dedos (WebXR Hand Tracking) nos botões clicáveis da cena
AFRAME.registerComponent('finger-touch', {
    schema: {
        rig: { type: 'selector', default: '#rig' },
        hoverDist: { type: 'number', default: 0.13 },
        pressDist: { type: 'number', default: 0.085 },
        cooldownMs: { type: 'number', default: 250 }
    },

    init: function () {
        this.pressedBtn = null;
        this.hoveredBtn = null;
        this.lastPressTime = 0;

        this._btnPos = new THREE.Vector3();
        this._jointNames = ['index-finger-tip', 'middle-finger-tip', 'thumb-tip'];
        this._touchPoints = this._jointNames.map(function () {
            return new THREE.Vector3();
        });
    },

    _getHandSide: function () {
        const ctrl = this.el.getAttribute('hand-tracking-controls');
        return ctrl && ctrl.hand ? ctrl.hand : null;
    },

    _clearInteraction: function () {
        if (this.pressedBtn) {
            this.pressedBtn.emit('mouseup');
            this.pressedBtn = null;
        }
        if (this.hoveredBtn) {
            this.hoveredBtn.emit('mouseleave');
            this.hoveredBtn = null;
        }
    },

    _collectTouchPoints: function (frame, refSpace, hand, rigMatrix) {
        let count = 0;
        for (let i = 0; i < this._jointNames.length; i++) {
            const joint = hand.get(this._jointNames[i]);
            if (!joint) continue;
            const pose = frame.getJointPose(joint, refSpace);
            if (!pose) continue;
            const p = pose.transform.position;
            this._touchPoints[count].set(p.x, p.y, p.z).applyMatrix4(rigMatrix);
            count++;
        }
        return count;
    },

    tick: function () {
        const scene = this.el.sceneEl;
        if (!scene || !scene.is('vr-mode')) {
            this._clearInteraction();
            return;
        }

        const xr = scene.renderer && scene.renderer.xr;
        const session = xr && xr.getSession();
        const frame = scene.frame;
        const refSpace = xr && xr.getReferenceSpace();
        const side = this._getHandSide();
        if (!session || !frame || !refSpace || !side) {
            this._clearInteraction();
            return;
        }

        let hand = null;
        for (const src of session.inputSources) {
            if (src.hand && src.handedness === side) {
                hand = src.hand;
                break;
            }
        }
        if (!hand) {
            this._clearInteraction();
            return;
        }

        const rigObj = this.data.rig ? this.data.rig.object3D : scene.object3D;
        rigObj.updateMatrixWorld();
        const touchCount = this._collectTouchPoints(frame, refSpace, hand, rigObj.matrixWorld);
        if (touchCount === 0) {
            this._clearInteraction();
            return;
        }

        const clickables = document.querySelectorAll('.clickable');
        let closestBtn = null;
        let closestDist = Infinity;

        for (let i = 0; i < clickables.length; i++) {
            const btn = clickables[i];
            if (!btn.object3D) continue;
            btn.object3D.getWorldPosition(this._btnPos);

            for (let j = 0; j < touchCount; j++) {
                const dist = this._touchPoints[j].distanceTo(this._btnPos);
                if (dist < closestDist) {
                    closestDist = dist;
                    closestBtn = btn;
                }
            }
        }

        // Destaque visual (hover) ao aproximar os dedos do botão
        const nextHover = closestDist < this.data.hoverDist ? closestBtn : null;
        if (nextHover !== this.hoveredBtn) {
            if (this.hoveredBtn) this.hoveredBtn.emit('mouseleave');
            if (nextHover) nextHover.emit('mouseenter');
            this.hoveredBtn = nextHover;
        }

        // Dispara o clique ao tocar no botão (com histerese para evitar cliques repetidos)
        const now = performance.now();
        if (closestBtn && closestDist < this.data.pressDist) {
            if (!this.pressedBtn && now - this.lastPressTime > this.data.cooldownMs) {
                this.pressedBtn = closestBtn;
                this.lastPressTime = now;
                closestBtn.emit('mousedown');
                closestBtn.emit('click');
            }
        } else if (this.pressedBtn && (!closestBtn || closestDist > this.data.pressDist + 0.02)) {
            this.pressedBtn.emit('mouseup');
            this.pressedBtn = null;
        }
    }
});
