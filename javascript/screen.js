/* Algumas ideias e mecânicas foram implementadas com recurso ao gemini, de modo a automatizar e acelerar o processo de desenvolvimento. 
O agente não gerou, no entanto, as ideias, estrutura e escolhas de design que definem este projeto nem nenhum dos assets ou elementos artísticos presentes. */
// Ecrã da sala de cinema
(function () {
    const GRID_COORDS = [
        { x: -1.5, y: 0.7 },
        { x: 1.5, y: 0.7 },
        { x: -1.5, y: -0.5 },
        { x: 1.5, y: -0.5 },
        { x: -1.5, y: -1.5 },
        { x: 1.5, y: -1.5 }
    ];

    function createEl(tag, attrs, parent) {
        const el = document.createElement(tag);
        Object.keys(attrs).forEach(function (k) {
            el.setAttribute(k, attrs[k]);
        });
        if (parent) parent.appendChild(el);
        return el;
    }

    function stopAllScreenVideos() {
        document.querySelectorAll('video[id^="dyn-vid-"]').forEach(function (video) {
            try {
                video.pause();
                video.currentTime = 0;
            } catch (e) {}
        });
    }

    function renderPageButton(screen, coord, label, isFocused) {
        const btn = createEl('a-plane', {
            width: '2.0',
            height: '0.4',
            position: `${coord.x} ${coord.y} 0.045`,
            color: isFocused ? '#95b3f9' : '#ffffff',
            shader: 'flat'
        }, screen);

        createEl('a-text', {
            value: label,
            align: 'center',
            position: '0 0 0.01',
            scale: '0.4 0.4 0.4',
            color: '#000000',
            font: 'exo2bold'
        }, btn);
    }

    function renderGallery(screen, mediaItems, currentPage, focusIndex) {
        const totalPages = Math.ceil(mediaItems.length / 4);

        createEl('a-text', {
            value: 'Galeria',
            position: '0 1.6 0.05',
            align: 'center',
            scale: '1.3 1.3 1.3',
            font: 'exo2bold',
            color: '#000000'
        }, screen);

        const focusCoord = GRID_COORDS[focusIndex];
        createEl('a-plane', {
            width: focusIndex >= 4 ? '2.2' : '2.1',
            height: focusIndex >= 4 ? '0.5' : '1.0',
            position: `${focusCoord.x} ${focusCoord.y} 0.04`,
            color: '#fd61c9',
            shader: 'flat'
        }, screen);

        const startIndex = currentPage * 4;
        for (let i = 0; i < 4; i++) {
            const item = mediaItems[startIndex + i];
            if (!item) continue;

            const coord = GRID_COORDS[i];
            const group = createEl('a-entity', {}, screen);

            createEl('a-image', {
                src: item.type === 'image' ? item.src : item.poster,
                width: '2.0',
                height: '0.9',
                position: `${coord.x} ${coord.y} 0.05`,
                material: 'shader: flat'
            }, group);

            if (item.type === 'video') {
                createEl('a-image', {
                    src: 'Images/play.png',
                    position: `${coord.x} ${coord.y} 0.08`,
                    width: '0.3',
                    height: '0.3',
                    material: 'shader: flat; transparent: true'
                }, group);
            }

            createEl('a-text', {
                value: item.name,
                align: 'center',
                position: `${coord.x} ${coord.y - 0.55} 0.05`,
                scale: '0.4 0.4 0.4',
                color: '#000000',
                font: 'exo2bold'
            }, group);
        }

        if (currentPage > 0) {
            renderPageButton(screen, GRID_COORDS[4], '<< Anterior', focusIndex === 4);
        }
        if (currentPage < totalPages - 1) {
            renderPageButton(screen, GRID_COORDS[5], 'Proximo >>', focusIndex === 5);
        }
    }

    function renderFullscreen(screen, highQualityMediaItems, currentPage, focusIndex) {
        const globalIndex = currentPage * 4 + focusIndex;
        const item = highQualityMediaItems[globalIndex];
        if (!item) return;

        if (item.type === 'image') {
            createEl('a-image', {
                src: item.src,
                width: '5.5',
                height: '2.8',
                position: '0 0.2 0.05'
            }, screen);
            return;
        }

        const videoId = `dyn-vid-${globalIndex}`;
        const assetsEl = document.querySelector('a-assets');
        let videoEl = document.getElementById(videoId);

        if (!videoEl) {
            videoEl = createEl('video', {
                id: videoId,
                src: item.src,
                loop: 'true',
                playsinline: 'true',
                crossorigin: 'anonymous'
            }, assetsEl);
        }
        videoEl.currentTime = 0;
        videoEl.play().catch(function () {});

        createEl('a-video', {
            src: `#${videoId}`,
            width: '5.5',
            height: '2.8',
            position: '0 0.2 0.05'
        }, screen);
    }

    window.buildScreenUI = function (screen, isOn, viewMode, mediaItems, currentPage, focusIndex, highQualityMediaItems) {
        stopAllScreenVideos();

        if (!isOn) {
            screen.setAttribute('visible', 'false');
            screen.innerHTML = '';
            return;
        }

        screen.setAttribute('visible', 'true');
        screen.innerHTML = '';

        createEl('a-plane', {
            width: '6.5',
            height: '3.8',
            material: 'color: #add8e6; shader: flat'
        }, screen);

        if (viewMode === 'gallery') {
            renderGallery(screen, mediaItems, currentPage, focusIndex);
        } else if (viewMode === 'fullscreen') {
            renderFullscreen(screen, highQualityMediaItems, currentPage, focusIndex);
        }
    };
})();
