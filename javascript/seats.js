/* Algumas ideias e mecânicas foram implementadas com recurso ao gemini, de modo a automatizar e acelerar o processo de desenvolvimento. 
O agente não gerou, no entanto, as ideias, estrutura e escolhas de design que definem este projeto nem nenhum dos assets ou elementos artísticos presentes. */
// Gera as filas de cadeiras da sala de cinema e blocos transparentes ao nível das almofadas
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
        const seatScale = 0.01;

        const rowLengthZ = (rows - 1) * spacing + 1.15;
        const rowCenterZ = this.data.startZ + ((rows - 1) * spacing) / 2 - 0.44 + spacing;
        const cushionHeight = 0.68;

        for (let i = 0; i < xs.length; i++) {
            const y = (xs.length - i - 1) * riseY;

            // Bloco transparente ao nível das almofadas ao longo de toda a fila
            const seatRow = document.createElement('a-box');
            seatRow.setAttribute('position', `${xs[i] + 0.12} ${y + cushionHeight - 0.03} ${rowCenterZ}`);
            seatRow.setAttribute('width', '0.98');
            seatRow.setAttribute('height', '0.25');
            seatRow.setAttribute('depth', rowLengthZ.toFixed(2));
            seatRow.setAttribute('material', 'visible: false');
            seatRow.setAttribute('class', 'teleportable');
            el.appendChild(seatRow);

            for (let r = 0; r < rows; r++) {
                const z = this.data.startZ + r * spacing;
                const chair = document.createElement('a-entity');
                chair.setAttribute('gltf-model', '#cadeira');
                chair.setAttribute('position', `${xs[i]} ${y} ${z}`);
                chair.setAttribute('rotation', '0 180 0');
                chair.setAttribute('scale', `${seatScale} ${seatScale} ${seatScale}`);
                chair.setAttribute('static-body', '');
                el.appendChild(chair);
            }
        }
    }
});
