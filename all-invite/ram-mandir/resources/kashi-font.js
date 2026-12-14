/* AMS Kashi uses legacy glyph encoding. Keep content and accessible labels
   in Unicode; convert only these visually checked display titles locally. */
(() => {
  const titles = new Map([
    ['राज', 'raja'], ['सिमरन', 'isamarna'],
    ['हल्दी', 'hldaI'], ['मेहंदी', 'maeh/daI'],
    ['संगीत', 'sa/gaIta'], ['बारात', 'baaraata'], ['विवाह', 'ivavaah'],
    ['हमारी कहानी', 'hmaarI kahaanaI'], ['मिलिए', 'imailaF'],
  ]);
  window.withKashiFont = (jsx) => (type, props, key) => {
    if (typeof type !== 'string' || !props || /^(option|input|textarea|button|script|style)$/.test(type)) return jsx(type, props, key);
    const convert = child => {
      if (Array.isArray(child)) return child.map(convert);
      if (typeof child !== 'string' || !titles.has(child)) return child;
      return jsx('span', { className: 'kashi-title', role: 'text', 'aria-label': child, children:
        jsx('span', { className: 'kashi-glyphs', 'aria-hidden': true, children: titles.get(child) }) });
    };
    return jsx(type, { ...props, children: convert(props.children) }, key);
  };
})();
