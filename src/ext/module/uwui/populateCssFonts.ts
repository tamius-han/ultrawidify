export function populateCssFonts(cssIn: string) {
  const css = cssIn
    .trim()
    .replace(/'html, body \{/g, ':host {')
    .replace(/'body \{/g, ':host {')
  ;

  // this is bad but I can't be bothered to do it the proper way
  const cssArr: string[] = css.split('@font-face');
  const cssRemainder = cssArr[cssArr.length - 1].split('}').slice(1).join('}');

  const cssOut = `
    ${cssArr[0]}
    @font-face {
      font-family: 'Heebo';
      src: url(__FONT_HEEBO__) format('truetype-variations');
      font-weight: 100 900;
      font-stretch: 75% 125%;
      font-style: normal;
      font-display: swap;
    }

    @font-face {
      font-family: 'Source Code Pro';
      src: url(__FONT_SCP__) format('truetype-variations');
      font-weight: 200 900;
      font-style: normal;
      font-display: swap;
    }

    @font-face {
      font-family: 'Source Code Pro';
      src: url(__FONT_SCPI__) format('truetype-variations');
      font-weight: 200 900;
      font-style: italic;
      font-display: swap;
    }
    ${cssRemainder};
  `;

  return cssOut
    .replace('__FONT_HEEBO__', chrome.runtime.getURL('/ui/res/fonts/Heebo.ttf'))
    .replace('__FONT_SCP__', chrome.runtime.getURL('/ui/res/fonts/SourceCodePro.ttf'))
    .replace('__FONT_SCPI__', chrome.runtime.getURL('/ui/res/fonts/SourceCodePro-Italic.ttf'))
    .replaceAll('html,', '')
  ;

}
