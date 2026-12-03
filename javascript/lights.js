/* Algumas ideias e mecânicas foram implementadas com recurso ao gemini, de modo a automatizar e acelerar o processo de desenvolvimento. 
O agente não gerou, no entanto, as ideias, estrutura e escolhas de design que definem este projeto nem nenhum dos assets ou elementos artísticos presentes. */
// Adiciona a grelha de luzes no teto da sala de cinema
document.addEventListener('DOMContentLoaded', function () {
    const container = document.getElementById('light-grid');
    if (!container) return;

    const xs = [-5, 5];
    const zs = [-5, 0, 5];
    const y = 4.9;

    xs.forEach(function (x) {
        zs.forEach(function (z) {
            const entity = document.createElement('a-entity');
            entity.setAttribute('position', `${x} ${y} ${z}`);

            const sphere = document.createElement('a-sphere');
            sphere.setAttribute('radius', '0.15');
            sphere.setAttribute('material', 'color: #ffaa33; emissive: #ffaa33; emissiveIntensity: 2.5');

            const light = document.createElement('a-light');
            light.setAttribute('type', 'point');
            light.setAttribute('color', '#ffaa33');
            light.setAttribute('intensity', '1.8');
            light.setAttribute('distance', '14');
            light.setAttribute('decay', '2');

            entity.appendChild(sphere);
            entity.appendChild(light);
            container.appendChild(entity);
        });
    });
});
