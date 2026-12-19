// Browsers can't list the languages they know, and trying every possible code
// takes about a second.
export const LANGUAGE_CODES = `
  af ak am ar as az ba be bg bm bn bo br bs ca ce cs cv cy da de dz ee el en eo es et eu fa ff fi fil fo fr
  fy ga gd gl gu gv ha he hi hr hu hy ia id ie ig ii is it ja jv ka ki kk kl km kn ko kok ks ku kw ky lb lg
  ln lo lt lu lv mg mi mk ml mn mr ms mt my nb nd ne nl nn no oc om or os pa pl ps pt qu rm rn ro ru rw sa
  sc sd se sg si sk sl sn so sq sr st su sv sw ta te tg th ti tk tn to tr tt ug uk ur uz vi wo xh yi yo zh
  zu
`.trim().split(/\s+/);
