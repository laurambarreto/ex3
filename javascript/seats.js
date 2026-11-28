// Gera as filas de cadeiras da sala de cinema
AFRAME.registerComponent('cinema-seats', {
    schema: {
        startZ: { type: 'number', default: -9.7 }
    },
    init: function () {
        const el = this.el;
        const xs = [-8.5, -6.0, -3.5, -1.0, 1.5, 4];
        const spacing = 1.05;
        const rows = 8;
        const riseY = 0.40;

        for (let r = 0; r < rows; r++) {
            const z = this.data.startZ + r * spacing;
            for (let i = 0; i < xs.length; i++) {
                const y = (xs.length - i - 1) * riseY;
                const chair = document.createElement('a-entity');
                chair.setAttribute('gltf-model', '#cadeira');
                chair.setAttribute('position', `${xs[i]} ${y} ${z}`);
                chair.setAttribute('rotation', '0 180 0');
                chair.setAttribute('scale', '0.01 0.01 0.01');
                chair.setAttribute('class', 'teleport-blocker');
                chair.setAttribute('static-body', '');
                el.appendChild(chair);
            }
        }
    }
});
