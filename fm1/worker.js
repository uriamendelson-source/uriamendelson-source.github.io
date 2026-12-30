// מרנדר תווים ברקע, כדי שהקליד ינגן מיד
importScripts("engine.js");
onmessage = e => { const { id, v, n, sr, sec, lab } = e.data, d = render(v, n, sr, sec, lab); postMessage({ id, n, d }, [d.buffer]); };
