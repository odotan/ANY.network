// Where windows go on a phone: from the bar at the top, if there is one, to the three buttons.
export const BAR = 58;   // their height, also in css/web.css
const foot = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--foot')) || 0;
export const phoneArea = () => { const top = document.querySelector('#bar:not([hidden])')?.offsetHeight || 0; return { x: -4, y: top - 2, w: innerWidth + 8, h: innerHeight - top - BAR - foot() + 4 }; };
