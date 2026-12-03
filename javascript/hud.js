/* Algumas ideias e mecânicas foram implementadas com recurso ao gemini, de modo a automatizar e acelerar o processo de desenvolvimento. 
O agente não gerou, no entanto, as ideias, estrutura e escolhas de design que definem este projeto nem nenhum dos assets ou elementos artísticos presentes. */
// Interface 2D no browser (reiniciar, avisos e verificação de proximidade)
(function () {
    let toastTimer = null;

    window.showToast = function (message, durationMs) {
        const toast = document.getElementById('hud-toast');
        if (!toast) return;
        toast.textContent = message;
        toast.classList.add('visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            toast.classList.remove('visible');
        }, durationMs || 1800);
    };

    window.isPlayerNear = function (el, maxDist) {
        const cam = document.querySelector('#camera');
        if (!cam || !el || !cam.object3D || !el.object3D) return true;
        const camPos = new THREE.Vector3();
        const elPos = new THREE.Vector3();
        cam.object3D.getWorldPosition(camPos);
        el.object3D.getWorldPosition(elPos);
        return camPos.distanceTo(elPos) <= (maxDist || 5.5);
    };

    document.addEventListener('DOMContentLoaded', function () {
        const scene = document.querySelector('a-scene');
        const hud = document.getElementById('vr-hud');
        const resetBtn = document.getElementById('hud-reset-btn');

        if (scene && hud) {
            scene.addEventListener('enter-vr', function () { hud.style.display = 'none'; });
            scene.addEventListener('exit-vr', function () { hud.style.display = 'block'; });
        }

        if (resetBtn && scene) {
            resetBtn.addEventListener('click', function () {
                const tp = scene.components['teleport-system'];
                const rig = document.querySelector('#rig');
                if (tp) tp.teleportRigTo(new THREE.Vector3(-54.8, 0, 0));
                if (rig) rig.setAttribute('rotation', '0 -90 0');
            });
        }
    });
})();
