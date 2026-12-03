/* Algumas ideias e mecânicas foram implementadas com recurso ao gemini, de modo a automatizar e acelerar o processo de desenvolvimento. 
O agente não gerou, no entanto, as ideias, estrutura e escolhas de design que definem este projeto nem nenhum dos assets ou elementos artísticos presentes. */
(function () {
    const BASE_Y = -3.1;

    const PLATFORMS = [
        // Plataforma inicial
        { x: -55.0, z: 0.0, w: 6.0, d: 9.0, topY: 0.0, color: '#172030', trim: '#c775de', pad: false },
        // Pista principal
        { x: -48.2, z: -2.2, w: 2.8, d: 2.8, topY: 0.6, trim: '#c775de' },
        { x: -44.0, z: 2.0, w: 2.8, d: 2.8, topY: 1.1, trim: '#fff18b' },
        { x: -39.6, z: -2.0, w: 2.6, d: 2.6, topY: 1.6, trim: '#c775de' },
        { x: -35.2, z: 1.8, w: 2.6, d: 2.6, topY: 1.2, trim: '#fff18b' },
        { x: -30.8, z: -1.8, w: 2.6, d: 2.6, topY: 1.8, trim: '#c775de' },
        { x: -26.6, z: 0.0, w: 2.8, d: 3.0, topY: 2.0, trim: '#fff18b' },
        // Lado esquerdo
        { x: -22.2, z: -3.6, w: 2.6, d: 2.6, topY: 2.2, trim: '#c775de' },
        { x: -16.8, z: -2.8, w: 2.6, d: 2.6, topY: 2.3, trim: '#fff18b' },
        // Lado direito
        { x: -22.2, z: 3.6, w: 2.6, d: 2.6, topY: 2.2, trim: '#fff18b' },
        { x: -16.8, z: 2.8, w: 2.6, d: 2.6, topY: 2.3, trim: '#c775de' },
        // Plataforma de ligação à sala de cinema
        { x: -11.6, z: 0.0, w: 3.2, d: 3.4, topY: 2.45, trim: '#4cdbff' }
    ];

    const FACADE_WALLS = [
        { pos: '-10.08 0.9 -5.85', w: 0.12, h: 8.2, d: 8.3, blocker: true },
        { pos: '-10.08 0.9 5.85', w: 0.12, h: 8.2, d: 8.3, blocker: true },
        { pos: '-10.08 4.75 0', w: 0.16, h: 0.5, d: 3.4, blocker: false }
    ];

    const DOOR_TRIM = [
        { pos: '-10.12 3.5 -1.75', h: 2.1, d: 0.12 },
        { pos: '-10.12 3.5 1.75', h: 2.1, d: 0.12 },
        { pos: '-10.12 4.52 0', h: 0.12, d: 3.62 }
    ];

    function createEl(tag, attrs, parent) {
        const el = document.createElement(tag);
        Object.keys(attrs).forEach(function (k) {
            el.setAttribute(k, attrs[k]);
        });
        if (parent) parent.appendChild(el);
        return el;
    }

    function createPadRing(parent, x, y, z, radius, color) {
        const wrap = createEl('a-entity', { position: `${x} ${y} ${z}` }, parent);
        createEl('a-ring', {
            'radius-inner': (radius * 0.78).toFixed(2),
            'radius-outer': radius.toFixed(2),
            rotation: '-90 0 0',
            material: `shader: flat; color: ${color}; side: double; opacity: 0.9; transparent: true`
        }, wrap);
        createEl('a-circle', {
            radius: (radius * 0.76).toFixed(2),
            rotation: '-90 0 0',
            position: '0 -0.005 0',
            material: `shader: flat; color: ${color}; opacity: 0.14; transparent: true`
        }, wrap);
    }

    function addPlatform(parent, cfg) {
        const h = cfg.topY - BASE_Y;
        const centerY = (BASE_Y + cfg.topY) / 2;
        const trim = cfg.trim || '#c775de';
        const group = createEl('a-entity', {}, parent);

        createEl('a-box', {
            position: `${cfg.x} ${centerY} ${cfg.z}`,
            width: cfg.w,
            height: h,
            depth: cfg.d,
            color: cfg.color || '#1e293b',
            material: 'roughness: 0.65; metalness: 0.25',
            class: 'teleportable'
        }, group);

        if (cfg.pad !== false) {
            createPadRing(group, cfg.x, cfg.topY + 0.012, cfg.z, Math.min(cfg.w, cfg.d) * 0.32, trim);
        }

        const stripH = 0.04;
        const stripY = cfg.topY - stripH / 2;
        [
            { x: cfg.x, z: cfg.z - cfg.d / 2, w: cfg.w, d: 0.06 },
            { x: cfg.x, z: cfg.z + cfg.d / 2, w: cfg.w, d: 0.06 },
            { x: cfg.x - cfg.w / 2, z: cfg.z, w: 0.06, d: cfg.d },
            { x: cfg.x + cfg.w / 2, z: cfg.z, w: 0.06, d: cfg.d }
        ].forEach(function (edge) {
            createEl('a-box', {
                position: `${edge.x} ${stripY} ${edge.z}`,
                width: edge.w,
                height: stripH,
                depth: edge.d,
                material: `shader: flat; color: ${trim}`
            }, group);
        });
    }

    AFRAME.registerComponent('obstacle-world', {
        init: function () {
            const root = this.el;

            // Plano inferior por baixo dos cubos
            createEl('a-box', {
                position: '-34 -3.2 0',
                width: 52,
                height: 0.4,
                depth: 24,
                color: '#3b0712',
                material: 'emissive: #000000; emissiveIntensity: 0.55; roughness: 0.45',
                class: 'teleport-blocker'
            }, root);

            for (let gx = -58; gx <= -12; gx += 2.6) {
                createEl('a-box', {
                    position: `${gx} -2.98 0`,
                    width: 0.05,
                    height: 0.02,
                    depth: 23.5,
                    material: 'shader: flat; color: #ff0000; opacity: 0.4; transparent: true'
                }, root);
            }

            // Plataformas e marcação inicial
            PLATFORMS.forEach(function (cfg) { addPlatform(root, cfg); });
            createPadRing(root, -54.8, 0.02, 0, 0.95, '#c775de');

            [-53.2, -52.4].forEach(function (ax) {
                createEl('a-triangle', {
                    position: `${ax} 0.02 0`,
                    rotation: '-90 -90 0',
                    'vertex-a': '0 0.35 0',
                    'vertex-b': '-0.3 -0.25 0',
                    'vertex-c': '0.3 -0.25 0',
                    material: 'shader: flat; color: #fff18b; opacity: 0.8'
                }, root);
            });

            // Porta aberta para a sala de cinema
            FACADE_WALLS.forEach(function (wall) {
                const attrs = {
                    position: wall.pos,
                    width: wall.w,
                    height: wall.h,
                    depth: wall.d,
                    color: '#111827'
                };
                if (wall.blocker) {
                    attrs.class = 'teleport-blocker';
                }
                createEl('a-box', attrs, root);
            });

            DOOR_TRIM.forEach(function (trim) {
                createEl('a-box', {
                    position: trim.pos,
                    width: 0.16,
                    height: trim.h,
                    depth: trim.d,
                    material: 'shader: flat; color: #4cdbff'
                }, root);
            });
        }
    });
})();
