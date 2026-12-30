/* Minimal renderer for the path composer template: {{holes}}, <sc-if>, <sc-for>, on* handlers. */
(function () {
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch) { Object.assign(this.state, patch); if (this.__render) this.__render(); }
    forceUpdate() { if (this.__render) this.__render(); }
  }
  window.DCLogic = DCLogic;

  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  const WHOLE = /^\{\{\s*([^}]+?)\s*\}\}$/;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const EVENTS = { onclick: 'click', onchange: 'input', oninput: 'input', onkeydown: 'keydown' };

  function lookup(scope, path) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    let v = scope;
    for (const k of path.split('.')) { if (v == null) return undefined; v = v[k]; }
    return v;
  }
  function interp(str, scope) {
    return str.replace(HOLE, (_, p) => { const v = lookup(scope, p); return v == null ? '' : String(v); });
  }
  function value(str, scope) {
    const m = str.match(WHOLE);
    return m ? lookup(scope, m[1]) : interp(str, scope);
  }
  function children(node, scope, out, inSvg) {
    node.childNodes.forEach((c) => render(c, scope, out, inSvg));
  }
  function render(node, scope, out, inSvg) {
    if (node.nodeType === 3) { out.push(document.createTextNode(interp(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    const tag = node.localName;
    if (tag === 'sc-if') { if (value(node.getAttribute('value'), scope)) children(node, scope, out, inSvg); return; }
    if (tag === 'sc-for') {
      const list = value(node.getAttribute('list'), scope) || [];
      const as = node.getAttribute('as') || 'item';
      list.forEach((item, i) => {
        const sub = Object.create(scope); sub[as] = item; sub.$index = i;
        children(node, sub, out, inSvg);
      });
      return;
    }
    const svg = inSvg || tag === 'svg';
    const el = svg ? document.createElementNS(SVGNS, tag) : document.createElement(tag);
    for (const a of Array.from(node.attributes)) {
      const name = a.name;
      if (name.indexOf('hint-') === 0) continue;
      if (EVENTS[name]) {
        const fn = value(a.value, scope);
        if (typeof fn === 'function') el.addEventListener(EVENTS[name], fn);
        continue;
      }
      const v = value(a.value, scope);
      if (v === undefined || v === null || v === false) continue;
      if (name === 'value' && tag === 'input') { el.value = v; continue; }
      el.setAttribute(name, v === true ? '' : String(v));
    }
    const sub = [];
    children(node, scope, sub, svg);
    sub.forEach((c) => el.appendChild(c));
    out.push(el);
  }

  const FOCUSABLE = 'button, a[href], input';
  window.DCMount = function (host, template, Logic, props) {
    const tpl = document.createElement('template');
    tpl.innerHTML = template;
    const c = new Logic(props);
    const draw = () => {
      const ae = document.activeElement;
      let focusId = null, focusIdx = -1, sel = null;
      if (ae && host.contains(ae)) {
        focusId = ae.id || null;
        focusIdx = Array.from(host.querySelectorAll(FOCUSABLE)).indexOf(ae);
        if (ae.tagName === 'INPUT') sel = [ae.selectionStart, ae.selectionEnd];
      }
      const scrolls = Array.from(host.querySelectorAll('[style*="overflow"]')).map((n) => n.scrollTop);
      const out = [];
      children(tpl.content, c.renderVals(), out, false);
      host.replaceChildren(...out);
      let target = focusId ? host.querySelector('[id="' + focusId + '"]') : null;
      if (!target && focusIdx >= 0) target = host.querySelectorAll(FOCUSABLE)[focusIdx] || null;
      if (target) {
        target.focus({ preventScroll: true });
        if (sel && target.setSelectionRange) try { target.setSelectionRange(sel[0], sel[1]); } catch (e) { /* not a text input */ }
      }
      Array.from(host.querySelectorAll('[style*="overflow"]')).forEach((n, i) => { if (scrolls[i]) n.scrollTop = scrolls[i]; });
    };
    c.__render = draw;
    draw();
    if (c.componentDidMount) c.componentDidMount();
    return c;
  };
})();

(function () {
const TEMPLATE = "<div class=\"dpc\" style=\"width: 100%; font-family: Inter, system-ui, sans-serif; color: #262626\">\n\n<sc-if value=\"{{showUrl}}\" hint-placeholder-val=\"{{ false }}\">\n<div style=\"display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; margin-bottom: 20px; border-radius: 999px; background: #ebebea; color: #525252; overflow: hidden; white-space: nowrap\">\n<svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"5\" y=\"11\" width=\"14\" height=\"9\" rx=\"2\"></rect><path d=\"M8 11V8a4 4 0 0 1 8 0v3\"></path></svg>\n<span class=\"dpc-mono\" style=\"overflow: hidden; text-overflow: ellipsis\">{{url}}</span>\n</div>\n</sc-if>\n\n<sc-if value=\"{{showTitle}}\" hint-placeholder-val=\"{{ true }}\">\n<h1 style=\"margin: 0 0 16px; font-size: {{h1Size}}; line-height: 1.2; font-weight: 700; letter-spacing: -0.01em; color: #141414\">{{title}}</h1>\n</sc-if>\n\n<div style=\"background: #ffffff; border: 1px solid #e5e5e5; border-radius: 14px; box-shadow: 0 1px 2px rgba(0,0,0,0.04)\">\n\n<sc-if value=\"{{dirStrip}}\" hint-placeholder-val=\"{{ false }}\">\n<div style=\"padding: 12px; background: #fafafa; border-bottom: 1px solid #ececec; border-radius: 14px 14px 0 0\">\n<div style=\"position: relative\">\n<button type=\"button\" id=\"dpc-dir-top\" class=\"dpc-dsel\" aria-haspopup=\"listbox\" aria-expanded=\"{{dirOpenTopStr}}\" onClick=\"{{toggleDirTop}}\" onKeyDown=\"{{dirKeys}}\">\n<span class=\"dpc-ico dir-ico\" aria-hidden=\"true\"><sc-if value=\"{{dirApp.isBiz}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"7\" width=\"18\" height=\"13\" rx=\"2\"></rect><path d=\"M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18\"></path></svg></sc-if><sc-if value=\"{{dirApp.isEstate}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 11l9-8 9 8\"></path><path d=\"M5 10v10h14V10\"></path><path d=\"M10 20v-6h4v6\"></path></svg></sc-if><sc-if value=\"{{dirApp.isCars}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 17v-4l2.5-5h13L21 13v4z\"></path><circle cx=\"7.5\" cy=\"17.5\" r=\"1.5\"></circle><circle cx=\"16.5\" cy=\"17.5\" r=\"1.5\"></circle></svg></sc-if></span>\n<span style=\"flex: 1; min-width: 0; display: flex; flex-direction: column; text-align: left\">\n<span style=\"font-size: 11px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: #6b6b6b\">Directory type</span>\n<span style=\"font-size: 15px; font-weight: 600; color: #141414; white-space: nowrap; overflow: hidden; text-overflow: ellipsis\">{{dirApp.name}}</span>\n</span>\n<svg class=\"{{dirChevTop}}\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#525252\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" style=\"flex: none\"><path d=\"M6 9l6 6 6-6\"></path></svg>\n</button>\n<sc-if value=\"{{dirOpenTop}}\" hint-placeholder-val=\"{{ false }}\">\n<button type=\"button\" tabindex=\"-1\" aria-hidden=\"true\" onClick=\"{{closeDir}}\" style=\"position: fixed; inset: 0; z-index: 29; padding: 0; border: 0; background: transparent; cursor: default\"></button>\n<ul role=\"listbox\" aria-labelledby=\"dpc-dir-top\" style=\"position: absolute; left: 0; top: calc(100% + 6px); z-index: 30; width: 100%; max-width: calc(100vw - 32px); margin: 0; padding: 6px; list-style: none; background: #ffffff; border: 1px solid #e5e5e5; border-radius: 12px; box-shadow: 0 12px 32px rgba(0,0,0,0.14); display: flex; flex-direction: column; gap: 2px; text-align: left; white-space: normal\">\n<sc-for list=\"{{dirsTop}}\" as=\"d\" hint-placeholder-count=\"3\">\n<li role=\"presentation\">\n<button type=\"button\" role=\"option\" aria-selected=\"{{d.sel}}\" class=\"dpc-opt {{d.cls}}\" onClick=\"{{d.pick}}\" onKeyDown=\"{{dirKeys}}\">\n<span class=\"dpc-ico dir-ico\" aria-hidden=\"true\"><sc-if value=\"{{d.isBiz}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"7\" width=\"18\" height=\"13\" rx=\"2\"></rect><path d=\"M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18\"></path></svg></sc-if><sc-if value=\"{{d.isEstate}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 11l9-8 9 8\"></path><path d=\"M5 10v10h14V10\"></path><path d=\"M10 20v-6h4v6\"></path></svg></sc-if><sc-if value=\"{{d.isCars}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 17v-4l2.5-5h13L21 13v4z\"></path><circle cx=\"7.5\" cy=\"17.5\" r=\"1.5\"></circle><circle cx=\"16.5\" cy=\"17.5\" r=\"1.5\"></circle></svg></sc-if></span>\n<span style=\"flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; text-align: left\">\n<span style=\"font-size: 14px; font-weight: 600; color: #141414\">{{d.name}}</span>\n<span style=\"font-size: 12px; line-height: 1.4; color: #6b6b6b\">{{d.desc}}</span>\n</span>\n<span aria-hidden=\"true\" style=\"width: 18px; flex: none; display: grid; place-items: center; color: #141414\"><sc-if value=\"{{d.on}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 12l5 5 9-10\"></path></svg></sc-if></span>\n</button>\n</li>\n</sc-for>\n</ul>\n</sc-if>\n</div>\n</div>\n</sc-if>\n\n<div style=\"display: flex; align-items: center; gap: 10px 16px; padding: {{barPad}}\">\n<nav aria-label=\"Breadcrumb\" style=\"flex: 1 1 auto; min-width: 0\">\n<ol style=\"list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: {{crumbWrap}}; align-items: center; gap: 2px 4px; overflow-x: {{crumbOverflow}}; font-size: 14px\">\n<sc-if value=\"{{dirInline}}\" hint-placeholder-val=\"{{ false }}\">\n<li style=\"position: relative; display: flex; align-items: center; flex: none\">\n<button type=\"button\" id=\"dpc-dir-top\" class=\"dpc-dsel-sm\" aria-haspopup=\"listbox\" aria-expanded=\"{{dirOpenTopStr}}\" aria-label=\"Directory type: {{dirApp.name}}\" onClick=\"{{toggleDirTop}}\" onKeyDown=\"{{dirKeys}}\">\n<span class=\"dpc-ico dir-ico\" aria-hidden=\"true\"><sc-if value=\"{{dirApp.isBiz}}\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"7\" width=\"18\" height=\"13\" rx=\"2\"></rect><path d=\"M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18\"></path></svg></sc-if><sc-if value=\"{{dirApp.isEstate}}\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 11l9-8 9 8\"></path><path d=\"M5 10v10h14V10\"></path><path d=\"M10 20v-6h4v6\"></path></svg></sc-if><sc-if value=\"{{dirApp.isCars}}\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 17v-4l2.5-5h13L21 13v4z\"></path><circle cx=\"7.5\" cy=\"17.5\" r=\"1.5\"></circle><circle cx=\"16.5\" cy=\"17.5\" r=\"1.5\"></circle></svg></sc-if></span>\n<span style=\"font-weight: 600; color: #141414; white-space: nowrap\">{{dirApp.name}}</span>\n<svg class=\"{{dirChevTop}}\" width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#525252\" stroke-width=\"2.25\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" style=\"flex: none\"><path d=\"M6 9l6 6 6-6\"></path></svg>\n</button>\n<sc-if value=\"{{dirOpenTop}}\" hint-placeholder-val=\"{{ false }}\">\n<button type=\"button\" tabindex=\"-1\" aria-hidden=\"true\" onClick=\"{{closeDir}}\" style=\"position: fixed; inset: 0; z-index: 29; padding: 0; border: 0; background: transparent; cursor: default\"></button>\n<ul role=\"listbox\" aria-labelledby=\"dpc-dir-top\" style=\"position: absolute; left: 0; top: calc(100% + 6px); z-index: 30; width: 340px; max-width: calc(100vw - 32px); margin: 0; padding: 6px; list-style: none; background: #ffffff; border: 1px solid #e5e5e5; border-radius: 12px; box-shadow: 0 12px 32px rgba(0,0,0,0.14); display: flex; flex-direction: column; gap: 2px; text-align: left; white-space: normal\">\n<sc-for list=\"{{dirsTop}}\" as=\"d\" hint-placeholder-count=\"3\">\n<li role=\"presentation\">\n<button type=\"button\" role=\"option\" aria-selected=\"{{d.sel}}\" class=\"dpc-opt {{d.cls}}\" onClick=\"{{d.pick}}\" onKeyDown=\"{{dirKeys}}\">\n<span class=\"dpc-ico dir-ico\" aria-hidden=\"true\"><sc-if value=\"{{d.isBiz}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"7\" width=\"18\" height=\"13\" rx=\"2\"></rect><path d=\"M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18\"></path></svg></sc-if><sc-if value=\"{{d.isEstate}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 11l9-8 9 8\"></path><path d=\"M5 10v10h14V10\"></path><path d=\"M10 20v-6h4v6\"></path></svg></sc-if><sc-if value=\"{{d.isCars}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 17v-4l2.5-5h13L21 13v4z\"></path><circle cx=\"7.5\" cy=\"17.5\" r=\"1.5\"></circle><circle cx=\"16.5\" cy=\"17.5\" r=\"1.5\"></circle></svg></sc-if></span>\n<span style=\"flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; text-align: left\">\n<span style=\"font-size: 14px; font-weight: 600; color: #141414\">{{d.name}}</span>\n<span style=\"font-size: 12px; line-height: 1.4; color: #6b6b6b\">{{d.desc}}</span>\n</span>\n<span aria-hidden=\"true\" style=\"width: 18px; flex: none; display: grid; place-items: center; color: #141414\"><sc-if value=\"{{d.on}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 12l5 5 9-10\"></path></svg></sc-if></span>\n</button>\n</li>\n</sc-for>\n</ul>\n</sc-if>\n</li>\n</sc-if>\n<sc-if value=\"{{noCrumbs}}\"><li style=\"display: flex; align-items: center; min-height: 32px; padding: 0 4px; font-size: 14px; color: #6b6b6b\">All locations \u00b7 All categories</li></sc-if>\n<sc-for list=\"{{crumbs}}\" as=\"c\" hint-placeholder-count=\"4\">\n<li style=\"display: flex; align-items: center; gap: 4px; flex: none\">\n<sc-if value=\"{{c.sep}}\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#a3a3a3\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M9 6l6 6-6 6\"></path></svg></sc-if>\n<sc-if value=\"{{c.isMore}}\"><button type=\"button\" class=\"dpc-icon\" aria-label=\"Show full path\" onClick=\"{{c.go}}\" style=\"width: 32px; height: 32px; font-weight: 700\">\u2026</button></sc-if>\n<sc-if value=\"{{c.isLink}}\"><a class=\"dpc-crumb\" href=\"{{c.href}}\" title=\"{{c.url}}\" onClick=\"{{c.go}}\" style=\"color: {{c.fg}}\"><sc-if value=\"{{c.isHome}}\"><svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 11l9-8 9 8\"></path><path d=\"M5 10v10h14V10\"></path></svg></sc-if><sc-if value=\"{{c.dirIcon}}\"><svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"></rect><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"></rect><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"></rect><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"></rect></svg></sc-if><sc-if value=\"{{c.pinIcon}}\"><svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z\"></path><circle cx=\"12\" cy=\"9.5\" r=\"2.5\"></circle></svg></sc-if><sc-if value=\"{{c.tagIcon}}\"><svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z\"></path><circle cx=\"7.5\" cy=\"7.5\" r=\"1.5\"></circle></svg></sc-if><span class=\"{{c.labelCls}}\">{{c.label}}</span></a></sc-if>\n<sc-if value=\"{{c.isCurrent}}\"><span aria-current=\"page\" style=\"display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 4px; font-weight: 600; color: #141414; white-space: nowrap\"><sc-if value=\"{{c.isHome}}\"><svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 11l9-8 9 8\"></path><path d=\"M5 10v10h14V10\"></path></svg></sc-if><sc-if value=\"{{c.dirIcon}}\"><svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"></rect><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"></rect><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"></rect><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"></rect></svg></sc-if><sc-if value=\"{{c.pinIcon}}\"><svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z\"></path><circle cx=\"12\" cy=\"9.5\" r=\"2.5\"></circle></svg></sc-if><sc-if value=\"{{c.tagIcon}}\"><svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z\"></path><circle cx=\"7.5\" cy=\"7.5\" r=\"1.5\"></circle></svg></sc-if><span class=\"{{c.labelCls}}\">{{c.label}}</span></span></sc-if>\n</li>\n</sc-for>\n</ol>\n</nav>\n<button type=\"button\" class=\"{{toggleCls}}\" aria-expanded=\"{{openStr}}\" aria-label=\"{{toggleAria}}\" onClick=\"{{toggle}}\">\n<sc-if value=\"{{open}}\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M6 15l6-6 6 6\"></path></svg></sc-if>\n<sc-if value=\"{{closed}}\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" aria-hidden=\"true\"><path d=\"M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1\"></path><circle cx=\"15\" cy=\"6\" r=\"2\"></circle><circle cx=\"9\" cy=\"12\" r=\"2\"></circle><circle cx=\"17\" cy=\"18\" r=\"2\"></circle></svg></sc-if>\n<sc-if value=\"{{showToggleText}}\"><span>{{toggleLabel}}</span></sc-if>\n</button>\n</div>\n\n<div style=\"display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: {{chipPad}}\">\n<span style=\"font-size: 13px; color: #6b6b6b\">Showing</span>\n<button type=\"button\" class=\"dpc-chip chip-loc\" onClick=\"{{openLoc}}\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z\"></path><circle cx=\"12\" cy=\"9.5\" r=\"2.5\"></circle></svg><span class=\"dpc-sr\">Location: </span>{{appLocName}}</button>\n<button type=\"button\" class=\"dpc-chip chip-cat\" onClick=\"{{openCat}}\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z\"></path><circle cx=\"7.5\" cy=\"7.5\" r=\"1.5\"></circle></svg><span class=\"dpc-sr\">Category: </span>{{appCatName}}</button>\n</div>\n\n<sc-if value=\"{{sheet}}\" hint-placeholder-val=\"{{ false }}\">\n<div aria-hidden=\"true\" style=\"position: fixed; inset: 0; z-index: 40; background: rgba(20,20,20,0.45)\"></div>\n</sc-if>\n\n<sc-if value=\"{{open}}\" hint-placeholder-val=\"{{ true }}\">\n<div role=\"{{shellRole}}\" aria-modal=\"{{modalStr}}\" aria-label=\"Choose location and category\" style=\"{{S.shell}};\">\n\n<sc-if value=\"{{sheet}}\" hint-placeholder-val=\"{{ false }}\">\n<div style=\"display: flex; align-items: center; justify-content: space-between; padding: 10px 6px 0 20px\">\n<h2 style=\"margin: 0; font-size: 18px; font-weight: 700; color: #141414\">Browse listings</h2>\n<button type=\"button\" class=\"dpc-icon\" aria-label=\"Close\" onClick=\"{{toggle}}\" style=\"width: 44px; height: 44px\"><svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" aria-hidden=\"true\"><path d=\"M6 6l12 12M18 6L6 18\"></path></svg></button>\n</div>\n<sc-if value=\"{{multi}}\">\n<div style=\"position: relative; margin: 10px 16px 0\">\n<button type=\"button\" id=\"dpc-dir-sheet\" class=\"dpc-dsel\" aria-haspopup=\"listbox\" aria-expanded=\"{{dirOpenSheetStr}}\" onClick=\"{{toggleDirSheet}}\" onKeyDown=\"{{dirKeys}}\">\n<span class=\"dpc-ico dir-ico\" aria-hidden=\"true\"><sc-if value=\"{{dirCur.isBiz}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"7\" width=\"18\" height=\"13\" rx=\"2\"></rect><path d=\"M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18\"></path></svg></sc-if><sc-if value=\"{{dirCur.isEstate}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 11l9-8 9 8\"></path><path d=\"M5 10v10h14V10\"></path><path d=\"M10 20v-6h4v6\"></path></svg></sc-if><sc-if value=\"{{dirCur.isCars}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 17v-4l2.5-5h13L21 13v4z\"></path><circle cx=\"7.5\" cy=\"17.5\" r=\"1.5\"></circle><circle cx=\"16.5\" cy=\"17.5\" r=\"1.5\"></circle></svg></sc-if></span>\n<span style=\"flex: 1; min-width: 0; display: flex; flex-direction: column; text-align: left\">\n<span style=\"font-size: 11px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: #6b6b6b\">Directory type</span>\n<span style=\"font-size: 15px; font-weight: 600; color: #141414; white-space: nowrap; overflow: hidden; text-overflow: ellipsis\">{{dirCur.name}}</span>\n</span>\n<svg class=\"{{dirChevSheet}}\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#525252\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" style=\"flex: none\"><path d=\"M6 9l6 6 6-6\"></path></svg>\n</button>\n<sc-if value=\"{{dirOpenSheet}}\" hint-placeholder-val=\"{{ false }}\">\n<button type=\"button\" tabindex=\"-1\" aria-hidden=\"true\" onClick=\"{{closeDir}}\" style=\"position: fixed; inset: 0; z-index: 29; padding: 0; border: 0; background: transparent; cursor: default\"></button>\n<ul role=\"listbox\" aria-labelledby=\"dpc-dir-sheet\" style=\"position: absolute; left: 0; top: calc(100% + 6px); z-index: 30; width: 100%; max-width: calc(100vw - 32px); margin: 0; padding: 6px; list-style: none; background: #ffffff; border: 1px solid #e5e5e5; border-radius: 12px; box-shadow: 0 12px 32px rgba(0,0,0,0.14); display: flex; flex-direction: column; gap: 2px; text-align: left; white-space: normal\">\n<sc-for list=\"{{dirsSheet}}\" as=\"d\" hint-placeholder-count=\"3\">\n<li role=\"presentation\">\n<button type=\"button\" role=\"option\" aria-selected=\"{{d.sel}}\" class=\"dpc-opt {{d.cls}}\" onClick=\"{{d.pick}}\" onKeyDown=\"{{dirKeys}}\">\n<span class=\"dpc-ico dir-ico\" aria-hidden=\"true\"><sc-if value=\"{{d.isBiz}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"7\" width=\"18\" height=\"13\" rx=\"2\"></rect><path d=\"M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18\"></path></svg></sc-if><sc-if value=\"{{d.isEstate}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 11l9-8 9 8\"></path><path d=\"M5 10v10h14V10\"></path><path d=\"M10 20v-6h4v6\"></path></svg></sc-if><sc-if value=\"{{d.isCars}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 17v-4l2.5-5h13L21 13v4z\"></path><circle cx=\"7.5\" cy=\"17.5\" r=\"1.5\"></circle><circle cx=\"16.5\" cy=\"17.5\" r=\"1.5\"></circle></svg></sc-if></span>\n<span style=\"flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; text-align: left\">\n<span style=\"font-size: 14px; font-weight: 600; color: #141414\">{{d.name}}</span>\n<span style=\"font-size: 12px; line-height: 1.4; color: #6b6b6b\">{{d.desc}}</span>\n</span>\n<span aria-hidden=\"true\" style=\"width: 18px; flex: none; display: grid; place-items: center; color: #141414\"><sc-if value=\"{{d.on}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 12l5 5 9-10\"></path></svg></sc-if></span>\n</button>\n</li>\n</sc-for>\n</ul>\n</sc-if>\n</div>\n</sc-if>\n<div style=\"display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding: 10px 16px 14px\">\n<sc-for list=\"{{tabs}}\" as=\"tb\" hint-placeholder-count=\"2\">\n<button type=\"button\" class=\"dpc-tab k-{{tb.kind}} {{tb.cls}}\" aria-pressed=\"{{tb.pressed}}\" onClick=\"{{tb.pick}}\">\n<span class=\"dpc-ico\" aria-hidden=\"true\"><sc-if value=\"{{tb.isLoc}}\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z\"></path><circle cx=\"12\" cy=\"9.5\" r=\"2.5\"></circle></svg></sc-if><sc-if value=\"{{tb.isCat}}\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z\"></path><circle cx=\"7.5\" cy=\"7.5\" r=\"1.5\"></circle></svg></sc-if></span>\n<span style=\"min-width: 0; display: flex; flex-direction: column; text-align: left\">\n<span style=\"font-size: 11px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: #6b6b6b\">{{tb.label}}</span>\n<span style=\"font-size: 14px; font-weight: 600; color: #141414; white-space: nowrap; overflow: hidden; text-overflow: ellipsis\">{{tb.summary}}</span>\n</span>\n</button>\n</sc-for>\n</div>\n</sc-if>\n\n<div style=\"{{S.body}};\">\n<sc-for list=\"{{panels}}\" as=\"p\" hint-placeholder-count=\"2\">\n<section class=\"k-{{p.kind}}\" aria-label=\"{{p.label}}\" style=\"flex: 1 1 300px; min-width: 0; display: flex; flex-direction: column; gap: 12px\">\n\n<sc-if value=\"{{p.showHead}}\" hint-placeholder-val=\"{{ true }}\">\n<div style=\"display: flex; align-items: center; gap: 12px\">\n<span class=\"dpc-ico\" aria-hidden=\"true\"><sc-if value=\"{{p.isLoc}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z\"></path><circle cx=\"12\" cy=\"9.5\" r=\"2.5\"></circle></svg></sc-if><sc-if value=\"{{p.isCat}}\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z\"></path><circle cx=\"7.5\" cy=\"7.5\" r=\"1.5\"></circle></svg></sc-if></span>\n<div style=\"flex: 1; min-width: 0\">\n<div style=\"font-size: 12px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: #6b6b6b\">{{p.label}}</div>\n<div style=\"font-size: 16px; font-weight: 600; color: #141414; white-space: nowrap; overflow: hidden; text-overflow: ellipsis\">{{p.summary}}</div>\n</div>\n<sc-if value=\"{{p.hasSel}}\"><button type=\"button\" class=\"dpc-link\" onClick=\"{{p.clear}}\">Clear</button></sc-if>\n</div>\n</sc-if>\n\n<div style=\"position: relative\">\n<label class=\"dpc-sr\" for=\"{{p.inputId}}\">{{p.placeholder}}</label>\n<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#737373\" stroke-width=\"2\" stroke-linecap=\"round\" aria-hidden=\"true\" style=\"position: absolute; left: 14px; top: 14px; pointer-events: none\"><circle cx=\"11\" cy=\"11\" r=\"7\"></circle><path d=\"M20 20l-3.5-3.5\"></path></svg>\n<input id=\"{{p.inputId}}\" class=\"dpc-input\" type=\"search\" autocomplete=\"off\" placeholder=\"{{p.placeholder}}\" value=\"{{p.query}}\" onChange=\"{{p.onQuery}}\" onKeyDown=\"{{p.onKey}}\">\n<sc-if value=\"{{p.searching}}\"><button type=\"button\" class=\"dpc-icon\" aria-label=\"Clear search\" onClick=\"{{p.clearQuery}}\" style=\"position: absolute; right: 4px; top: 4px\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" aria-hidden=\"true\"><path d=\"M6 6l12 12M18 6L6 18\"></path></svg></button></sc-if>\n</div>\n\n<sc-if value=\"{{p.browsing}}\" hint-placeholder-val=\"{{ true }}\">\n<div style=\"display: flex; align-items: center; gap: 4px; min-height: 36px\">\n<sc-if value=\"{{p.canUp}}\"><button type=\"button\" class=\"dpc-icon\" aria-label=\"{{p.upLabel}}\" title=\"{{p.upLabel}}\" onClick=\"{{p.goUp}}\" style=\"border: 1px solid #e5e5e5; width: 32px; height: 32px; margin-right: 4px\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M9 14L4 9l5-5\"></path><path d=\"M4 9h11a5 5 0 0 1 5 5v6\"></path></svg></button></sc-if>\n<nav aria-label=\"{{p.trailLabel}}\" style=\"flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0 2px\">\n<sc-for list=\"{{p.trail}}\" as=\"t\" hint-placeholder-count=\"2\">\n<sc-if value=\"{{t.sep}}\"><svg width=\"12\" height=\"12\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#a3a3a3\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M9 6l6 6-6 6\"></path></svg></sc-if>\n<sc-if value=\"{{t.link}}\"><button type=\"button\" class=\"dpc-trail\" onClick=\"{{t.go}}\">{{t.label}}</button></sc-if>\n<sc-if value=\"{{t.cur}}\"><span aria-current=\"true\" style=\"font-size: 13px; font-weight: 600; color: #141414; padding: 4px\">{{t.label}}</span></sc-if>\n</sc-for>\n</nav>\n<sc-if value=\"{{p.clearInTrail}}\"><button type=\"button\" class=\"dpc-link\" onClick=\"{{p.clear}}\">Clear</button></sc-if>\n</div>\n<div style=\"max-height: {{listMax}}; overflow-y: auto; border: 1px solid #ececec; border-radius: 10px; padding: 4px; display: flex; flex-direction: column; gap: 2px\">\n<sc-for list=\"{{p.rows}}\" as=\"r\" hint-placeholder-count=\"5\">\n<button type=\"button\" class=\"dpc-row {{r.cls}}\" aria-pressed=\"{{r.pressed}}\" onClick=\"{{r.pick}}\">\n<span class=\"dpc-dot\" aria-hidden=\"true\"></span>\n<span style=\"flex: 1; min-width: 0; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap\">{{r.name}}</span>\n<span class=\"dpc-badge\">{{r.count}}<span class=\"dpc-sr\"> listings</span></span>\n<sc-if value=\"{{r.hasKids}}\"><svg class=\"dpc-chev\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M9 6l6 6-6 6\"></path></svg></sc-if>\n<sc-if value=\"{{r.noKids}}\"><span aria-hidden=\"true\" style=\"width: 16px; flex: none\"></span></sc-if>\n</button>\n</sc-for>\n</div>\n<sc-if value=\"{{p.isLeaf}}\"><p style=\"margin: 0; display: flex; align-items: flex-start; gap: 8px; font-size: 13px; line-height: 1.45; color: #525252\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" aria-hidden=\"true\" style=\"flex: none; margin-top: 1px\"><circle cx=\"12\" cy=\"12\" r=\"9\"></circle><path d=\"M12 11v5M12 8h.01\"></path></svg><span>{{p.leafNote}}</span></p></sc-if>\n</sc-if>\n\n<sc-if value=\"{{p.searching}}\" hint-placeholder-val=\"{{ false }}\">\n<sc-if value=\"{{p.hasResults}}\">\n<div role=\"status\" style=\"min-height: 36px; display: flex; align-items: center; font-size: 13px; color: #525252\">{{p.resultsNote}}</div>\n<div style=\"max-height: {{listMax}}; overflow-y: auto; border: 1px solid #ececec; border-radius: 10px; padding: 4px; display: flex; flex-direction: column; gap: 2px\">\n<sc-for list=\"{{p.results}}\" as=\"r\" hint-placeholder-count=\"3\">\n<button type=\"button\" class=\"dpc-row {{r.cls}}\" aria-pressed=\"{{r.pressed}}\" onClick=\"{{r.pick}}\">\n<span class=\"dpc-dot\" aria-hidden=\"true\"></span>\n<span style=\"flex: 1; min-width: 0; text-align: left; display: flex; flex-direction: column; gap: 2px\">\n<span>{{r.pre}}<mark>{{r.hit}}</mark>{{r.post}}</span>\n<span style=\"font-size: 12px; font-weight: 400; color: #6b6b6b\">{{r.ctx}}</span>\n</span>\n<span class=\"dpc-badge\">{{r.count}}<span class=\"dpc-sr\"> listings</span></span>\n<sc-if value=\"{{r.hasKids}}\"><svg class=\"dpc-chev\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M9 6l6 6-6 6\"></path></svg></sc-if>\n<sc-if value=\"{{r.noKids}}\"><span aria-hidden=\"true\" style=\"width: 16px; flex: none\"></span></sc-if>\n</button>\n</sc-for>\n</div>\n</sc-if>\n<sc-if value=\"{{p.noResults}}\">\n<div role=\"status\" style=\"border: 1px dashed #d4d4d4; border-radius: 10px; padding: 28px 20px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 8px\">\n<svg width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#a3a3a3\" stroke-width=\"1.75\" stroke-linecap=\"round\" aria-hidden=\"true\"><circle cx=\"11\" cy=\"11\" r=\"7\"></circle><path d=\"M20 20l-3.5-3.5\"></path></svg>\n<div style=\"font-size: 15px; font-weight: 600; color: #141414\">{{p.emptyTitle}}</div>\n<div style=\"font-size: 13px; line-height: 1.45; color: #525252; max-width: 300px\">Check the spelling, or clear the search to browse level by level.</div>\n<button type=\"button\" class=\"dpc-btn2\" onClick=\"{{p.clearQuery}}\" style=\"margin-top: 4px\">Clear search</button>\n</div>\n</sc-if>\n</sc-if>\n\n</section>\n</sc-for>\n</div>\n\n<div style=\"{{S.foot}};\">\n<div style=\"{{S.pathBox}};\">\n<sc-if value=\"{{hasSegs}}\">\n<div role=\"group\" aria-label=\"Selected path\" style=\"display: flex; flex-wrap: {{segWrap}}; align-items: center; gap: 4px; overflow-x: auto; color: #737373; white-space: nowrap; padding-bottom: 2px\">\n<sc-for list=\"{{segs}}\" as=\"sg\" hint-placeholder-count=\"3\">\n<sc-if value=\"{{sg.sep}}\"><span class=\"dpc-mono\" aria-hidden=\"true\">/</span></sc-if><button type=\"button\" class=\"dpc-seg {{sg.cls}}\" title=\"{{sg.title}}\" onClick=\"{{sg.go}}\">{{sg.slug}}</button>\n</sc-for>\n</div>\n</sc-if>\n<div style=\"font-size: 12px; line-height: 1.45; color: #6b6b6b; margin-top: {{hintGap}}\">{{pathHint}}</div>\n</div>\n<div style=\"{{S.btnRow}};\">\n<button type=\"button\" class=\"dpc-btn2\" disabled=\"{{resetOff}}\" onClick=\"{{reset}}\">Reset</button>\n<button type=\"button\" class=\"dpc-btn\" style=\"{{S.browse}};\" onClick=\"{{apply}}\">Browse listings<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 12h14M13 6l6 6-6 6\"></path></svg></button>\n</div>\n</div>\n\n</div>\n</sc-if>\n\n</div>\n</div>";
class Component extends DCLogic {
  dirsMeta() {
    return [
      { key: 'business', name: 'Business', desc: 'Shops, restaurants and services', icon: 'biz', factor: 1 },
      { key: 'real-estate', name: 'Real estate', desc: 'Homes, flats and commercial space', icon: 'estate', factor: 0.21 },
      { key: 'cars', name: 'Cars', desc: 'New and used vehicles', icon: 'cars', factor: 0.14 }
    ];
  }

  tree(kind, dir) {
    if (kind === 'loc') return [
      ['Bangladesh', 'bangladesh', 412, [
        ['Dhaka', 'dhaka', 268, [['Mirpur', 'mirpur', 74], ['Gulshan', 'gulshan', 61], ['Dhanmondi', 'dhanmondi', 58], ['Uttara', 'uttara', 45], ['Banani', 'banani', 30]]],
        ['Chattogram', 'chattogram', 96, [['Agrabad', 'agrabad', 40], ['Nasirabad', 'nasirabad', 31], ['Patenga', 'patenga', 25]]],
        ['Sylhet', 'sylhet', 48, [['Zindabazar', 'zindabazar', 28], ['Ambarkhana', 'ambarkhana', 20]]]
      ]],
      ['India', 'india', 305, [
        ['West Bengal', 'west-bengal', 140, [['Kolkata', 'kolkata', 122], ['Siliguri', 'siliguri', 18]]],
        ['Maharashtra', 'maharashtra', 165, [['Mumbai', 'mumbai', 118], ['Pune', 'pune', 47]]]
      ]],
      ['Nepal', 'nepal', 88, [
        ['Bagmati', 'bagmati', 88, [['Kathmandu', 'kathmandu', 61], ['Lalitpur', 'lalitpur', 27]]]
      ]]
    ];
    if (dir === 'real-estate') return [
      ['Apartment', 'apartment', 0, [['For rent', 'for-rent', 48], ['For sale', 'for-sale', 36]]],
      ['House', 'house', 0, [['Duplex', 'duplex', 14], ['Villa', 'villa', 9]]],
      ['Commercial', 'commercial', 0, [['Office', 'office', 22], ['Shop', 'shop', 17], ['Warehouse', 'warehouse', 6]]],
      ['Land', 'land', 19]
    ];
    if (dir === 'cars') return [
      ['Sedan', 'sedan', 0, [['Toyota', 'toyota', 31], ['Honda', 'honda', 18]]],
      ['SUV', 'suv', 0, [['Toyota', 'toyota', 15], ['Mitsubishi', 'mitsubishi', 12]]],
      ['Motorbike', 'motorbike', 27],
      ['Microbus', 'microbus', 11]
    ];
    return [
      ['Restaurant', 'restaurant', 186, [
        ['Bangali', 'bangali', 64, [['Buffet', 'buffet', 21], ['Fine dining', 'fine-dining', 12], ['Street food', 'street-food', 31]]],
        ['Chinese', 'chinese', 48, [['Dim sum', 'dim-sum', 20], ['Szechuan', 'szechuan', 28]]],
        ['Italian', 'italian', 44, [['Pizza', 'pizza', 30], ['Pasta', 'pasta', 14]]],
        ['Thai', 'thai', 30]
      ]],
      ['Hotel', 'hotel', 92, [['Resort', 'resort', 30], ['Boutique', 'boutique', 22], ['Budget', 'budget', 40]]],
      ['Healthcare', 'healthcare', 140, [['Hospital', 'hospital', 38], ['Dental clinic', 'dental-clinic', 42], ['Pharmacy', 'pharmacy', 60]]],
      ['Shopping', 'shopping', 120, [['Fashion', 'fashion', 52], ['Electronics', 'electronics', 41], ['Groceries', 'groceries', 27]]],
      ['Education', 'education', 77, [['School', 'school', 45], ['Coaching centre', 'coaching-centre', 32]]]
    ];
  }

  idx(kind, dir) {
    this._ix = this._ix || {};
    const ck = kind + ':' + dir;
    if (this._ix[ck]) return this._ix[ck];
    const meta = this.dirsMeta().filter((m) => m.key === dir)[0];
    const factor = kind === 'loc' && meta ? meta.factor : 1;
    const map = {};
    const walk = (arr, parent, depth) => arr.map((item) => {
      const key = parent ? parent + '/' + item[1] : item[1];
      const node = { key: key, name: item[0], slug: item[1], count: 0, parent: parent, depth: depth, kids: [] };
      map[key] = node;
      if (item[3]) {
        node.kids = walk(item[3], key, depth + 1);
        node.count = node.kids.reduce((a, k) => a + map[k].count, 0);
      } else {
        node.count = Math.max(1, Math.round(item[2] * factor));
      }
      return key;
    });
    const roots = walk(this.tree(kind, dir), null, 0);
    this._ix[ck] = { map: map, roots: roots, total: roots.reduce((a, k) => a + map[k].count, 0) };
    return this._ix[ck];
  }

  chain(kind, key, dir) {
    const map = this.idx(kind, dir).map;
    const out = [];
    let k = key;
    while (k && map[k]) { out.unshift(map[k]); k = map[k].parent; }
    return out;
  }

  st(name, fallback) {
    const s = this.state || {};
    return s[name] !== undefined ? s[name] : fallback;
  }

  componentDidMount() {
    this.onResize = () => {
      const w = window.innerWidth;
      if (w !== (this.state || {}).vw) this.setState({ vw: w });
    };
    window.addEventListener('resize', this.onResize);
    this.onResize();
  }

  componentWillUnmount() {
    if (this.onResize) window.removeEventListener('resize', this.onResize);
  }

  layout() {
    const l = this.props.layout || 'auto';
    if (l !== 'auto') return l;
    const w = this.st('vw', typeof window !== 'undefined' ? window.innerWidth : 1280);
    return w < 640 ? 'mobile' : w < 1000 ? 'tablet' : 'desktop';
  }

  name(kind, key, dir) {
    if (!key) return kind === 'loc' ? 'All locations' : 'All categories';
    const n = this.idx(kind, dir).map[key];
    return n ? n.name : key;
  }

  panel(kind, key, q, isMobile, dir) {
    const isLoc = kind === 'loc';
    const ix = this.idx(kind, dir);
    const map = ix.map;
    const allLabel = isLoc ? 'All locations' : 'All categories';
    const subNoun = isLoc ? 'sub-locations' : 'sub-categories';
    const setKey = (k) => this.setState({ [kind + 'Key']: k, [kind + 'Q']: '' });
    const node = key ? map[key] : null;
    const chain = this.chain(kind, key, dir);
    const isLeaf = !!node && node.kids.length === 0;
    const scope = isLeaf ? (node.parent ? map[node.parent] : null) : node;
    const kidKeys = scope ? scope.kids : ix.roots;
    const total = scope ? scope.count : ix.total;

    const head = {
      name: scope ? 'All of ' + scope.name : allLabel,
      count: total, hasKids: false, noKids: true,
      cls: isLeaf ? '' : 'is-on', pressed: isLeaf ? 'false' : 'true',
      pick: () => setKey(scope ? scope.key : '')
    };
    const rows = [head].concat(kidKeys.map((k) => {
      const n = map[k];
      const on = key === k;
      return {
        name: n.name, count: n.count,
        hasKids: n.kids.length > 0, noKids: n.kids.length === 0,
        cls: on ? 'is-on' : '', pressed: on ? 'true' : 'false',
        pick: () => setKey(on ? (n.parent || '') : k)
      };
    }));

    const trail = [{ label: allLabel, sep: false, cur: !key, link: !!key, go: () => setKey('') }]
      .concat(chain.map((n, i) => ({ label: n.name, sep: true, cur: i === chain.length - 1, link: i !== chain.length - 1, go: () => setKey(n.key) })));

    const upLabel = node ? (node.parent ? 'Up to ' + map[node.parent].name : 'Back to ' + allLabel.toLowerCase()) : '';

    const ql = q.trim().toLowerCase();
    const searching = ql.length > 0;
    const results = !searching ? [] : Object.keys(map).map((k) => map[k])
      .filter((n) => n.name.toLowerCase().indexOf(ql) !== -1)
      .sort((a, b) => a.depth - b.depth || a.name.localeCompare(b.name))
      .map((n) => {
        const i = n.name.toLowerCase().indexOf(ql);
        const on = key === n.key;
        return {
          pre: n.name.slice(0, i), hit: n.name.slice(i, i + ql.length), post: n.name.slice(i + ql.length),
          ctx: n.parent ? this.chain(kind, n.parent, dir).map((x) => x.name).join(' › ') : 'Top level',
          count: n.count, hasKids: n.kids.length > 0, noKids: n.kids.length === 0,
          cls: on ? 'is-on' : '', pressed: on ? 'true' : 'false',
          pick: () => setKey(n.key)
        };
      });

    return {
      kind: kind, isLoc: isLoc, isCat: !isLoc,
      label: isLoc ? 'Location' : 'Category',
      summary: node ? node.name : allLabel,
      hasSel: !!node, clear: () => setKey(''),
      showHead: !isMobile, clearInTrail: isMobile && !!node,
      placeholder: isLoc ? 'Search any location' : 'Search any category',
      inputId: 'dpc-q-' + kind,
      query: q,
      onQuery: (e) => this.setState({ [kind + 'Q']: e.target.value }),
      clearQuery: () => this.setState({ [kind + 'Q']: '' }),
      onKey: (e) => {
        if (e.key === 'Escape') this.setState({ [kind + 'Q']: '' });
        if (e.key === 'Enter' && results.length) { e.preventDefault(); results[0].pick(); }
      },
      browsing: !searching, searching: searching,
      trail: trail, trailLabel: (isLoc ? 'Location' : 'Category') + ' levels',
      canUp: !!node, upLabel: upLabel, goUp: () => setKey(node && node.parent ? node.parent : ''),
      rows: rows,
      isLeaf: isLeaf,
      leafNote: isLeaf ? node.name + ' has no ' + subNoun + '. This is the deepest level.' : '',
      results: results, hasResults: results.length > 0, noResults: searching && results.length === 0,
      resultsNote: results.length + (results.length === 1 ? ' match' : ' matches') + ' across all levels',
      emptyTitle: 'No ' + (isLoc ? 'locations' : 'categories') + ' match “' + q.trim() + '”'
    };
  }

  renderVals() {
    const P = this.props;
    const lay = this.layout();
    const isMobile = lay === 'mobile';
    const metas = this.dirsMeta();
    const multi = P.multi === 'on' && metas.length > 1;
    const DEF = 'business';
    const validDir = (d) => (multi && metas.some((m) => m.key === d)) ? d : DEF;
    const dir = validDir(this.st('dir', P.initDir || DEF));
    const appDir = validDir(this.st('appDir', P.appliedDir || DEF));
    const valid = (kind, k, d) => (k && this.idx(kind, d).map[k]) ? k : '';
    const locKey = valid('loc', this.st('locKey', P.initLoc || ''), dir);
    const catKey = valid('cat', this.st('catKey', P.initCat || ''), dir);
    const appLoc = valid('loc', this.st('appLoc', P.appliedLoc || ''), appDir);
    const appCat = valid('cat', this.st('appCat', P.appliedCat || ''), appDir);
    const locQ = this.st('locQ', P.locQuery || '');
    const catQ = this.st('catQ', P.catQuery || '');
    const open = this.st('open', (P.mode || 'open') === 'open');
    const tab = this.st('tab', P.tab === 'category' ? 'cat' : 'loc');
    const crumbsOpen = this.st('crumbsOpen', P.crumbs === 'full');
    const menuSpot = isMobile && open ? 'sheet' : 'top';
    const dirOpen = multi ? this.st('dirOpen', P.dirMenu === 'open' ? menuSpot : '') : '';
    const chrome = P.chrome || 'none';
    const urlFor = (d, l, c) => 'site.com/' + ['all-listings', multi ? d : '', l, c].filter(Boolean).join('/') + '/';
    const metaOf = (d) => metas.filter((m) => m.key === d)[0];

    const nav = (d, l, c) => (e) => {
      if (e && e.preventDefault) e.preventDefault();
      const dd = d || DEF;
      this.setState({ appDir: dd, dir: dd, appLoc: l, appCat: c, locKey: l, catKey: c, locQ: '', catQ: '', crumbsOpen: false, open: false, dirOpen: '' });
    };

    const aLoc = this.chain('loc', appLoc, appDir);
    const aCat = this.chain('cat', appCat, appDir);
    const dirInline = multi && !isMobile && open;
    const all = [];
    if (multi && !dirInline) all.push({ label: metaOf(appDir).name, kind: 'dir', first: true, d: appDir, l: '', c: '' });
    aLoc.forEach((n, i) => all.push({ label: n.name, kind: 'loc', first: i === 0, d: appDir, l: n.key, c: '' }));
    aCat.forEach((n, i) => all.push({ label: n.name, kind: 'cat', first: i === 0, d: appDir, l: appLoc, c: n.key }));
    const last = all.length - 1;
    let crumbs = all.map((c, i) => ({
      label: c.label,
      labelCls: isMobile && c.kind === 'home' && last > 0 ? 'dpc-sr' : '',
      href: '#/' + urlFor(c.d, c.l, c.c).replace('site.com/', ''),
      url: urlFor(c.d, c.l, c.c),
      go: nav(c.d, c.l, c.c),
      sep: i > 0 || dirInline, isMore: false, isLink: i !== last, isCurrent: i === last,
      isHome: c.kind === 'home', dirIcon: c.kind === 'dir',
      pinIcon: c.kind === 'loc' && c.first, tagIcon: c.kind === 'cat' && c.first,
      fg: c.kind === 'loc' ? '#1d4ed8' : c.kind === 'cat' ? '#9a3f07' : c.kind === 'dir' ? '#262626' : '#404040'
    }));
    if (isMobile && !crumbsOpen && crumbs.length > 3) {
      crumbs = [crumbs[0], { sep: true, isMore: true, isLink: false, isCurrent: false, go: () => this.setState({ crumbsOpen: true }) }].concat(crumbs.slice(-2));
    }

    const pl = this.panel('loc', locKey, locQ, isMobile, dir);
    const pc = this.panel('cat', catKey, catQ, isMobile, dir);
    const panels = isMobile ? [tab === 'cat' ? pc : pl] : [pl, pc];
    const tabs = [
      { kind: 'loc', isLoc: true, isCat: false, label: 'Location', summary: pl.summary, cls: tab === 'loc' ? 'is-on' : '', pressed: tab === 'loc' ? 'true' : 'false', pick: () => this.setState({ tab: 'loc' }) },
      { kind: 'cat', isLoc: false, isCat: true, label: 'Category', summary: pc.summary, cls: tab === 'cat' ? 'is-on' : '', pressed: tab === 'cat' ? 'true' : 'false', pick: () => this.setState({ tab: 'cat' }) }
    ];

    const hasPath = !!(appLoc || appCat);
    const mkDirs = (spot) => metas.map((m) => {
      const on = m.key === (spot === 'top' ? appDir : dir);
      let desc = m.desc;
      let pick;
      if (spot === 'top') {
        if (on && hasPath) desc = 'Go to all ' + m.name.toLowerCase() + ' listings';
        pick = on ? (hasPath ? nav(m.key, '', '') : () => this.setState({ dirOpen: '' })) : nav(m.key, appLoc, '');
      } else {
        pick = () => this.setState(on ? { dirOpen: '' } : { dir: m.key, catKey: '', catQ: '', dirOpen: '' });
      }
      return {
        key: m.key, name: m.name, desc: desc, count: this.idx('cat', m.key).total,
        isBiz: m.icon === 'biz', isEstate: m.icon === 'estate', isCars: m.icon === 'cars',
        on: on, sel: on ? 'true' : 'false', cls: on ? 'is-on' : '', pick: pick
      };
    });
    const dirsTop = mkDirs('top');
    const dirsSheet = mkDirs('sheet');
    const dirApp = dirsTop.filter((d) => d.on)[0] || dirsTop[0];
    const dirCur = dirsSheet.filter((d) => d.on)[0] || dirsSheet[0];
    const openMenu = (spot) => () => this.setState({ dirOpen: dirOpen === spot ? '' : spot });

    const segs = (multi ? [{ slug: dir, cls: 'seg-dir', title: 'Change directory type', go: () => this.setState({ dirOpen: menuSpot }) }] : [])
      .concat(this.chain('loc', locKey, dir).map((n) => ({ slug: n.slug, cls: 'seg-loc', title: 'Step back to ' + n.name, go: () => this.setState({ locKey: n.key, locQ: '', tab: 'loc' }) })))
      .concat(this.chain('cat', catKey, dir).map((n) => ({ slug: n.slug, cls: 'seg-cat', title: 'Step back to ' + n.name, go: () => this.setState({ catKey: n.key, catQ: '', tab: 'cat' }) })));

    const ln = appLoc ? this.name('loc', appLoc, appDir) : '';
    const cn = appCat ? this.name('cat', appCat, appDir) : '';
    const dn = multi ? metaOf(appDir).name : '';
    const title = ln && cn ? cn + ' in ' + ln : ln ? (dn ? dn + ' listings in ' : 'Listings in ') + ln : cn ? cn + ' listings' : dn ? dn + ' listings' : 'All listings';
    const hasApplied = !!(appLoc || appCat || (multi && appDir !== DEF));

    const S = isMobile ? {
      shell: 'position: fixed; left: 0; right: 0; bottom: 0; top: 48px; z-index: 41; background: #ffffff; border-radius: 18px 18px 0 0; display: flex; flex-direction: column; box-shadow: 0 -8px 30px rgba(0,0,0,0.18)',
      body: 'flex: 1; min-height: 0; overflow-y: auto; padding: 14px 16px 16px; border-top: 1px solid #ececec',
      foot: 'display: flex; flex-direction: column; gap: 12px; padding: 12px 16px 16px; border-top: 1px solid #ececec; background: #ffffff',
      pathBox: 'min-width: 0',
      btnRow: 'display: flex; gap: 8px',
      browse: 'flex: 1',
      dirStrip: 'padding: 12px',
      dirBox: 'flex: 1 1 100%'
    } : {
      shell: 'border-top: 1px solid #ececec',
      body: 'display: flex; flex-wrap: wrap; gap: 24px 32px; padding: 20px',
      foot: 'display: flex; flex-wrap: wrap; align-items: center; gap: 16px 24px; padding: 16px 20px; border-top: 1px solid #ececec; background: #fafafa; border-radius: 0 0 14px 14px',
      pathBox: 'flex: 1 1 360px; min-width: 0',
      btnRow: 'display: flex; gap: 8px; flex: none; margin-left: auto',
      browse: 'flex: none',
      dirStrip: 'padding: 12px 20px',
      dirBox: 'flex: 0 1 380px; min-width: 260px'
    };

    return {
      S: S,
      showUrl: chrome === 'page',
      showTitle: chrome !== 'none',
      url: urlFor(appDir, appLoc, appCat),
      title: title,
      h1Size: isMobile ? '24px' : '30px',
      barPad: isMobile ? '12px 12px 4px 14px' : '14px 16px 6px 20px',
      chipPad: isMobile ? '0 14px 14px' : '0 20px 16px',
      crumbWrap: isMobile && !crumbsOpen ? 'nowrap' : 'wrap',
      crumbs: crumbs,
      multi: multi,
      dirStrip: false,
      dirInline: dirInline,
      noCrumbs: crumbs.length === 0 && !dirInline,
      crumbOverflow: isMobile ? 'auto' : 'visible',
      dirsTop: dirsTop,
      dirsSheet: dirsSheet,
      dirApp: dirApp,
      dirCur: dirCur,
      dirOpenTop: dirOpen === 'top' && dirInline,
      dirOpenTopStr: dirOpen === 'top' ? 'true' : 'false',
      dirChevTop: dirOpen === 'top' ? 'dpc-rot' : '',
      toggleDirTop: openMenu('top'),
      dirOpenSheet: dirOpen === 'sheet',
      dirOpenSheetStr: dirOpen === 'sheet' ? 'true' : 'false',
      dirChevSheet: dirOpen === 'sheet' ? 'dpc-rot' : '',
      toggleDirSheet: openMenu('sheet'),
      closeDir: () => this.setState({ dirOpen: '' }),
      dirKeys: (e) => { if (e.key === 'Escape') this.setState({ dirOpen: '' }); },
      openDir: () => this.setState({ dirOpen: 'top' }),
      appDirName: dn,
      open: open, closed: !open, openStr: open ? 'true' : 'false',
      sheet: isMobile && open,
      shellRole: isMobile ? 'dialog' : 'region',
      modalStr: isMobile ? 'true' : 'false',
      toggle: () => this.setState({ open: !open, dirOpen: '' }),
      toggleCls: isMobile ? 'dpc-icon' : 'dpc-btn2',
      showToggleText: !isMobile,
      toggleLabel: open ? 'Close' : hasApplied ? 'Change path' : 'Choose location or category',
      toggleAria: isMobile ? (open ? 'Close path picker' : 'Change location or category') : undefined,
      openLoc: () => this.setState({ open: true, tab: 'loc' }),
      openCat: () => this.setState({ open: true, tab: 'cat' }),
      appLocName: this.name('loc', appLoc, appDir),
      appCatName: this.name('cat', appCat, appDir),
      tabs: tabs,
      panels: panels,
      listMax: isMobile ? 'none' : lay === 'tablet' ? '284px' : '304px',
      segs: segs.map((g, i) => Object.assign(g, { sep: i > 0 })),
      hasSegs: segs.length > 0,
      hintGap: segs.length ? '6px' : '0',
      segWrap: isMobile ? 'nowrap' : 'wrap',
      pathHint: (multi ? dirCur.name + ' · ' : '') + pl.summary + ' · ' + pc.summary + (segs.length ? ' — select a segment to step back to it.' : ' — nothing picked yet.'),
      resetOff: !locKey && !catKey && !locQ && !catQ,
      reset: () => this.setState({ locKey: '', catKey: '', locQ: '', catQ: '' }),
      apply: () => this.setState({ appDir: dir, appLoc: locKey, appCat: catKey, locQ: '', catQ: '', open: false, crumbsOpen: false, dirOpen: '' })
    };
  }
}
window.DPC = { mount: (host, props) => window.DCMount(host, TEMPLATE, Component, props || {}) };
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-dpc]').forEach((el) => window.DPC.mount(el, JSON.parse(el.getAttribute('data-dpc'))));
});
})();
