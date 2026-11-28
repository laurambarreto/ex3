// Carregar nos botões com a ponta do dedo indicador
AFRAME.registerComponent('finger-touch', {
    init: function () {
        this.lastPressed = false;
        this.tip = null;
        this._tipPos = new THREE.Vector3();
        this._btnPos = new THREE.Vector3();
    },

    tick: function () {
        if (!this.tip) {
            this.tip = this.el.querySelector('.a-hand-tracking-joint[data-joint="index-finger-tip"]');
            return;
        }

        this.tip.object3D.getWorldPosition(this._tipPos);
        const clickables = document.querySelectorAll('.clickable');
        let touching = false;

        for (let i = 0; i < clickables.length; i++) {
            const btn = clickables[i];
            btn.object3D.getWorldPosition(this._btnPos);
            if (this._tipPos.distanceTo(this._btnPos) < 0.10) {
                touching = true;
                if (!this.lastPressed) {
                    this.lastPressed = true;
                    btn.emit('click');
                    btn.emit('mousedown');
                    setTimeout(function () { btn.emit('mouseup'); }, 150);
                }
                break;
            }
        }

        if (!touching) {
            this.lastPressed = false;
        }
    }
});
