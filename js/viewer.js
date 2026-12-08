/* Slide viewer: OpenSeadragon wrapper with microscope-style objectives and structure labels. */
(function () {
  // Zoom relative to "fit whole slide". The enhanced slides are ~4x their source resolution,
  // so the higher objectives now land on real (sharpened) pixels instead of blur.
  const OBJECTIVES = [
    { label: '4×', zoom: 1 },
    { label: '10×', zoom: 2.5 },
    { label: '40×', zoom: 6 },
    { label: '100×', zoom: 12 },
  ];

  class Viewer {
    constructor(host, opts = {}) {
      this.opts = Object.assign({ tools: true, compact: false, navigator: false, labels: true }, opts);
      this.host = host;
      this.el = HL.h('<div class="osd"></div>');
      host.appendChild(this.el);
      this.listeners = [];
      this.pins = [];
      this.pinsOn = false;
      this.pinsAllowed = true;
      this.osd = OpenSeadragon({
        element: this.el,
        prefixUrl: '',
        showNavigationControl: false,
        showNavigator: !!this.opts.navigator,
        navigatorPosition: 'BOTTOM_RIGHT',
        navigatorSizeRatio: 0.16,
        navigatorAutoFade: false,
        navigatorBackground: '#121725',
        navigatorBorderColor: '#2a3147',
        navigatorDisplayRegionColor: '#9aa0f2',
        visibilityRatio: 0.55,
        constrainDuringPan: true,
        minZoomImageRatio: 0.85,
        maxZoomPixelRatio: 1.0,
        animationTime: 0.5,
        springStiffness: 8,
        zoomPerScroll: 1.25,
        smoothTileEdgesMinZoom: 1.1,
        gestureSettingsMouse: { clickToZoom: false, dblClickToZoom: true, flickEnabled: true },
        keyboardShortcuts: false,
        imageLoaderLimit: 2,
      });
      this.osd.addHandler('animation', () => this._emit());
      this.osd.addHandler('zoom', () => this._updateObjective());
      this.osd.addHandler('open', () => {
        this._updateObjective();
        this._placePins();
        this._emit();
        this.opts.onOpen && this.opts.onOpen();
      });
      if (this.opts.tools) this._buildTools();
    }

    _buildTools() {
      const t = HL.h(`<div class="viewer-tools ${this.opts.compact ? 'compact' : ''}" role="toolbar" aria-label="Microscope controls"></div>`);
      const keys = ['Q', 'W', 'E', 'R'];
      OBJECTIVES.forEach((o, i) => {
        const b = HL.h(`<button class="vt-btn obj" title="Objective ${o.label}${this.opts.compact ? '' : ' (key ' + keys[i] + ')'}" aria-pressed="false">${o.label}</button>`);
        b.onclick = () => this.objective(i);
        t.appendChild(b);
      });
      t.appendChild(HL.h('<span class="sep"></span>'));
      const zin = HL.h('<button class="vt-btn vt-zoom" title="Zoom in"><svg viewBox="0 0 24 24"><path d="M12 6v12M6 12h12"/></svg></button>');
      const zout = HL.h('<button class="vt-btn vt-zoom" title="Zoom out"><svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button>');
      const fit = HL.h('<button class="vt-btn" title="Fit whole slide"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>');
      const rot = HL.h('<button class="vt-btn" title="Rotate 90°"><svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.1-5M19 4v4.5h-4.5"/></svg></button>');
      zin.onclick = () => { this.osd.viewport.zoomBy(1.6); this.osd.viewport.applyConstraints(); };
      zout.onclick = () => { this.osd.viewport.zoomBy(1 / 1.6); this.osd.viewport.applyConstraints(); };
      fit.onclick = () => this.osd.viewport.goHome();
      rot.onclick = () => this.osd.viewport.setRotation((this.osd.viewport.getRotation() + 90) % 360);
      [zin, zout, fit, rot].forEach((b) => t.appendChild(b));
      if (this.opts.labels) {
        t.appendChild(HL.h('<span class="sep"></span>'));
        this.labelBtn = HL.h(`<button class="vt-btn" aria-pressed="false" title="Show structure labels${this.opts.compact ? '' : ' (key L)'}"><svg viewBox="0 0 24 24"><path d="M4 5h9l7 7-7 7H4z"/><circle cx="8.5" cy="12" r="1.6"/></svg>${this.opts.compact ? '' : '<span>Labels</span>'}</button>`);
        this.labelBtn.onclick = () => this.toggleLabels();
        t.appendChild(this.labelBtn);
      }
      this.tools = t;
      this.objBtns = [...t.querySelectorAll('.obj')];
      this.host.appendChild(t);
    }

    open(url, { rotation = 0, flip = false, pins = [] } = {}) {
      this.pins = pins || [];
      this.osd.clearOverlays();
      this.osd.viewport.setRotation(rotation);
      this.osd.viewport.setFlip(flip);
      this.osd.open({ type: 'image', url, buildPyramid: true });
      this._syncLabelBtn();
    }

    // ----- structure labels -----
    _placePins() {
      this.osd.clearOverlays();
      const item = this.osd.world.getItemAt(0);
      if (!item || !this.pins.length) return;
      const b = item.getBounds();
      this.pins.forEach((p) => {
        const el = HL.h(`<div class="pin" title="${HL.esc(p.note || p.label)}"><span class="pin-dot"></span><span class="pin-label">${HL.esc(p.label)}${p.note ? `<small>${HL.esc(p.note)}</small>` : ''}</span></div>`);
        this.osd.addOverlay({ element: el, location: new OpenSeadragon.Point(b.x + p.x * b.width, b.y + p.y * b.height), placement: OpenSeadragon.Placement.CENTER, checkResize: false, rotationMode: OpenSeadragon.OverlayRotationMode.NO_ROTATION });
      });
      this._applyPinVisibility();
    }
    _applyPinVisibility() {
      this.el.classList.toggle('pins-on', this.pinsOn && this.pinsAllowed);
    }
    _syncLabelBtn() {
      if (!this.labelBtn) return;
      const usable = this.pinsAllowed && this.pins.length > 0;
      this.labelBtn.disabled = !usable;
      this.labelBtn.setAttribute('aria-pressed', String(usable && this.pinsOn));
      this.labelBtn.title = !this.pins.length ? 'No labels for this slide yet' : !this.pinsAllowed ? 'Labels unlock after you answer' : 'Show structure labels (key L)';
    }
    toggleLabels(force) {
      if (!this.pinsAllowed || !this.pins.length) return;
      this.pinsOn = force === undefined ? !this.pinsOn : !!force;
      this._applyPinVisibility();
      this._syncLabelBtn();
    }
    allowLabels(allowed) {
      this.pinsAllowed = allowed;
      if (!allowed) this.pinsOn = false;
      this._applyPinVisibility();
      this._syncLabelBtn();
    }
    hasPins() { return this.pins.length > 0; }

    objective(i) {
      const vp = this.osd.viewport;
      const center = vp.getCenter();
      vp.zoomTo(Math.min(vp.getHomeZoom() * OBJECTIVES[i].zoom, vp.getMaxZoom()), center);
      vp.applyConstraints();
    }

    _updateObjective() {
      if (!this.objBtns) return;
      const vp = this.osd.viewport;
      const r = vp.getZoom() / vp.getHomeZoom();
      const maxR = vp.getMaxZoom() / vp.getHomeZoom();
      let idx = 0;
      OBJECTIVES.forEach((o, i) => { if (r >= Math.min(o.zoom, maxR) * 0.8) idx = i; });
      this.objBtns.forEach((b, i) => {
        b.setAttribute('aria-pressed', String(i === idx));
        b.disabled = i > 0 && Math.min(OBJECTIVES[i].zoom, maxR) <= OBJECTIVES[i - 1].zoom * 1.05;
      });
    }

    // Normalized view state so viewers showing different images can follow each other.
    getView() {
      const vp = this.osd.viewport;
      const item = this.osd.world.getItemAt(0);
      if (!item) return null;
      const c = vp.getCenter();
      const b = item.getBounds();
      return { z: vp.getZoom() / vp.getHomeZoom(), x: (c.x - b.x) / b.width, y: (c.y - b.y) / b.height };
    }
    setView(v, immediately) {
      const vp = this.osd.viewport;
      const item = this.osd.world.getItemAt(0);
      if (!item || !v) return;
      const b = item.getBounds();
      vp.zoomTo(vp.getHomeZoom() * v.z, null, immediately);
      vp.panTo(new OpenSeadragon.Point(b.x + v.x * b.width, b.y + v.y * b.height), immediately);
    }
    onChange(fn) { this.listeners.push(fn); }
    _emit() { this.listeners.forEach((fn) => fn(this)); }

    destroy() {
      try { this.osd.destroy(); } catch {}
      this.el.remove();
      this.tools && this.tools.remove();
    }
  }

  // Link several viewers: moving one moves the others to the same relative spot.
  HL.linkViewers = (viewers, isEnabled) => {
    let lock = false;
    viewers.forEach((v) =>
      v.onChange((src) => {
        if (lock || !isEnabled()) return;
        const view = src.getView();
        if (!view) return;
        lock = true;
        viewers.forEach((o) => o !== src && o.setView(view, true));
        lock = false;
      })
    );
  };

  HL.Viewer = Viewer;
  HL.OBJECTIVES = OBJECTIVES;
})();
