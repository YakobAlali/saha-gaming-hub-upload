export const fonts = {
  classic: 'Inter, Arial, sans-serif', editorial: 'Georgia, serif', rounded: '"Arial Rounded MT Bold", "Trebuchet MS", sans-serif',
  heavy: 'Impact, "Arial Black", sans-serif', humanist: '"Trebuchet MS", sans-serif', typewriter: '"Courier New", monospace',
  pixel: 'Consolas, monospace', roman: '"Palatino Linotype", Georgia, serif', slanted: '"Segoe UI", sans-serif',
  techno: '"Lucida Console", monospace', engraved: 'Garamond, Georgia, serif', script: '"Segoe Print", cursive'
};
export const inks = ['solid','gradient','neon','toon','pop','gummy','prism'];
export function validDisplayStyle(style) {
  return !!style && Object.hasOwn(fonts,style.font) && inks.includes(style.ink) &&
    [style.first,style.second].every(value => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value));
}
export function styledName(name, style, safe) {
  if (!validDisplayStyle(style)) return '<bdi>'+safe(name)+'</bdi>';
  return '<bdi class="studio-name font-'+style.font+' ink-'+style.ink+'" style="--display-font:'+fonts[style.font].replaceAll('"',"'")+';--ink-a:'+style.first+';--ink-b:'+style.second+'">'+safe(name)+'</bdi>';
}
