/* Algumas ideias e mecânicas foram implementadas com recurso ao gemini, de modo a automatizar e acelerar o processo de desenvolvimento. 
O agente não gerou, no entanto, as ideias, estrutura e escolhas de design que definem este projeto nem nenhum dos assets ou elementos artísticos presentes. */
// Controlo da interface do cinema e navegação na galeria
AFRAME.registerComponent('ui-controller', {
    init: function () {
        let isOn = false;
        let viewMode = 'gallery';
        let currentPage = 0;
        let focusIndex = 0;

        const mediaItems = [];
        for (let i = 1; i <= 6; i++) {
            mediaItems.push({
                type: 'image',
                src: `Images/image${i}.jpg`,
                name: `Imagem ${i}`
            });
        }
        const highQualityMediaItems = [];
        for (let i = 1; i <= 6; i++) {
            highQualityMediaItems.push({
                type: 'image',
                src: `Images/image${i}.png`,
                name: `Imagem HQ${i}`
            });
        }
        for (let i = 1; i <= 6; i++) {
            mediaItems.push({
                type: 'video',
                src: `Videos/video${i}.mp4`,
                poster: `Images/thumb${i}.png`,
                name: `Video ${i}`
            });
        }

        const screenEl = document.querySelector('#cinema-screen');

        function playButtonSound(el) {
            if (el && el.components && el.components.sound) {
                el.components.sound.playSound();
            }
        }

        function updateScreen() {
            buildScreenUI(screenEl, isOn, viewMode, mediaItems, currentPage, focusIndex, highQualityMediaItems);
        }

        function bindButton(selector, hoverScale, normalScale, onClick) {
            const el = document.querySelector(selector);
            if (!el) return;
            el.addEventListener('mouseenter', function () { el.setAttribute('scale', hoverScale); });
            el.addEventListener('mouseleave', function () { el.setAttribute('scale', normalScale); });
            el.addEventListener('click', function () {
                if (window.isPlayerNear && !window.isPlayerNear(el, 5.5)) {
                    if (window.showToast) window.showToast('Aproxima-te da consola do cinema!', 2000);
                    return;
                }
                playButtonSound(el);
                onClick();
            });
        }

        bindButton('#on-off', '1.1 1.1 1.1', '1.0 1.0 1.0', function () {
            isOn = !isOn;
            viewMode = 'gallery';
            currentPage = 0;
            focusIndex = 0;
            updateScreen();
        });

        bindButton('#btn-ok', '1.1 1.1 1.1', '1.0 1.0 1.0', function () {
            if (!isOn || viewMode !== 'gallery') return;
            const totalPages = Math.ceil(mediaItems.length / 4);

            if (focusIndex < 4) {
                const globalIndex = currentPage * 4 + focusIndex;
                if (globalIndex < mediaItems.length) {
                    viewMode = 'fullscreen';
                    updateScreen();
                }
            } else if (focusIndex === 4 && currentPage > 0) {
                currentPage--;
                focusIndex = 0;
                updateScreen();
            } else if (focusIndex === 5 && currentPage < totalPages - 1) {
                currentPage++;
                focusIndex = 0;
                updateScreen();
            }
        });

        bindButton('#btn-back', '1.1 1.1 1.1', '1.0 1.0 1.0', function () {
            if (!isOn || viewMode !== 'fullscreen') return;
            viewMode = 'gallery';
            updateScreen();
        });

        [
            { selector: '#arrow-up', canMove: function () { return focusIndex >= 2; }, delta: -2 },
            { selector: '#arrow-down', canMove: function () { return focusIndex <= 3; }, delta: 2 },
            { selector: '#arrow-left', canMove: function () { return focusIndex % 2 !== 0; }, delta: -1 },
            { selector: '#arrow-right', canMove: function () { return focusIndex % 2 === 0; }, delta: 1 }
        ].forEach(function (arrow) {
            bindButton(arrow.selector, '1.2 1.2 1.2', '1.0 1.0 1.0', function () {
                if (!isOn || viewMode !== 'gallery') return;
                if (arrow.canMove()) {
                    focusIndex += arrow.delta;
                    updateScreen();
                }
            });
        });
    }
});
