// Where windows go on a phone: from the bar at the top, if there is one, to the three buttons.
export const BAR = 58;   // their height, also in css/web.css
export const phoneArea = () => { const top = document.querySelector('#bar:not([hidden])')?.offsetHeight || 0; return { x: -4, y: top - 2, w: innerWidth + 8, h: innerHeight - top - BAR + 4 }; };
