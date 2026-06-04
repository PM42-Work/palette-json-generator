import React, { useState, useRef, useEffect } from 'react';
import { usePaletteStore } from './store';
import chroma from 'chroma-js';

export default function App() {
  const store = usePaletteStore();
  
  // Basic Color State
  const [colorName, setColorName] = useState('New Color');
  const [colorVal, setColorVal] = useState('#FF0055');
  
  // Color Ramp State
  const [gradName, setGradName] = useState('Cyberpunk');
  const [rampStopsCount, setRampStopsCount] = useState(10);
  const [gradStops, setGradStops] = useState([
    { color: '#00FFFF', pos: 0.0 },
    { color: '#FF00FF', pos: 0.5 },
    { color: '#1A0033', pos: 1.0 }
  ]);
  const [activeStopIndex, setActiveStopIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const rampRef = useRef(null);

  // Image Extraction State
  const [imgObj, setImgObj] = useState(null);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [previewColors, setPreviewColors] = useState([]);
  const canvasRef = useRef(null);

  // Inline Editing State
  const [editColorIdx, setEditColorIdx] = useState(null);
  const [editColorName, setEditColorName] = useState('');
  const [editGradIdx, setEditGradIdx] = useState(null);
  const [editGradName, setEditGradName] = useState('');

  // --- Image Extraction Handlers ---
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const img = new Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => setImgObj(img);
  };

  useEffect(() => {
    if (!imgObj || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    canvas.width = imgObj.width;
    canvas.height = imgObj.height;
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
    ctx.drawImage(imgObj, 0, 0);
    
    const newColors = [];
    for(let i = 1; i <= 5; i++) {
      const x = Math.floor(canvas.width * (i / 6));
      const y = Math.floor(canvas.height * (i / 6));
      try {
        const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
        newColors.push({ name: `Extracted ${i}`, value: [r, g, b] });
      } catch (err) { console.warn("Canvas tainted", err); }
    }
    setPreviewColors(newColors);
  }, [imgObj, brightness, contrast]);


  // --- Color Ramp Logic ---
  const getGradientCss = (stops) => {
    if (stops.length === 0) return 'transparent';
    if (stops.length === 1) return stops[0].color;
    const sorted = [...stops].sort((a, b) => a.pos - b.pos);
    // Leverage modern CSS OKLAB interpolation for an accurate visual preview
    return `linear-gradient(to right in oklab, ${sorted.map(s => `${s.color} ${s.pos * 100}%`).join(', ')})`;
  };

  const handleRampClick = (e) => {
    if (isDragging || !rampRef.current) return;
    const rect = rampRef.current.getBoundingClientRect();
    const newPos = parseFloat(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)).toFixed(3));

    let newColor = '#ffffff';
    if (gradStops.length > 1) {
      const sorted = [...gradStops].sort((a, b) => a.pos - b.pos);
      const colors = sorted.map(s => s.color);
      const domains = sorted.map(s => s.pos);
      const scale = chroma.scale(colors).domain(domains).mode('oklab');
      newColor = scale(newPos).hex();
    }
    setGradStops([...gradStops, { color: newColor, pos: newPos }]);
    setActiveStopIndex(gradStops.length);
  };

  const handlePointerDown = (e, index) => {
    e.stopPropagation();
    e.target.setPointerCapture(e.pointerId);
    setActiveStopIndex(index);
    setIsDragging(true);
  };

  const handlePointerMove = (e, index) => {
    if (!isDragging || activeStopIndex !== index || !rampRef.current) return;
    const rect = rampRef.current.getBoundingClientRect();
    const newPos = parseFloat(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)).toFixed(3));
    setGradStops(prev => {
      const next = [...prev];
      next[index] = { ...next[index], pos: newPos };
      return next;
    });
  };

  const handlePointerUp = (e) => {
    e.target.releasePointerCapture(e.pointerId);
    setIsDragging(false);
  };

  const updateActiveStop = (field, value) => {
    const updated = [...gradStops];
    updated[activeStopIndex][field] = field === 'pos' ? parseFloat(value) : value;
    setGradStops(updated);
  };

  const removeActiveStop = () => {
    if (gradStops.length <= 2) return; 
    const updated = gradStops.filter((_, i) => i !== activeStopIndex);
    setGradStops(updated);
    setActiveStopIndex(0);
  };

  const renderValue = (val) => Array.isArray(val) ? `[${val.join(', ')}]` : val;
  const getCssValue = (val) => Array.isArray(val) ? `rgb(${val.join(',')})` : val;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      <header className="flex justify-between items-center border-b border-gray-700 pb-4">
        <h1 className="text-3xl font-bold">Palette Generator</h1>
        <div className="space-x-4">
          <button onClick={store.resetPalette} className="text-gray-400 hover:text-white font-semibold px-4 py-2 rounded transition-colors">
            Reset
          </button>
          <button onClick={store.exportJSON} className="bg-blue-600 hover:bg-blue-500 px-6 py-2 rounded text-white font-semibold shadow-lg transition-colors">
            Export JSON
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* === LEFT COLUMN - TOOLS === */}
        <div className="space-y-6">
          
          <div className="bg-gray-800 p-5 rounded-xl border border-gray-700">
            <h2 className="text-xl font-semibold mb-4">Add Solid Color</h2>
            <div className="flex space-x-2">
              <input type="color" value={colorVal} onChange={(e) => setColorVal(e.target.value)} className="w-12 h-10 rounded cursor-pointer bg-transparent" />
              <input type="text" value={colorName} onChange={(e) => setColorName(e.target.value)} className="flex-1 bg-gray-900 p-2 rounded outline-none border border-gray-600 focus:border-blue-500" />
              <button onClick={() => store.addColor(colorName, colorVal)} className="bg-blue-600 px-5 rounded font-bold hover:bg-blue-500 shadow transition-colors">+</button>
            </div>
          </div>

          <div className="bg-gray-800 p-5 rounded-xl border border-gray-700 select-none">
            <h2 className="text-xl font-semibold mb-4">ColorRamp (OKLAB)</h2>
            <div className="flex space-x-2 mb-6">
               <input type="text" value={gradName} onChange={(e) => setGradName(e.target.value)} className="flex-1 bg-gray-900 p-2 rounded outline-none border border-gray-600 focus:border-blue-500" placeholder="Gradient Name" />
               <div className="flex items-center space-x-2 bg-gray-900 px-3 rounded border border-gray-600 text-sm">
                  <span className="text-gray-400">Stops:</span>
                  <input type="number" min="2" max="50" value={rampStopsCount} onChange={(e) => setRampStopsCount(e.target.value)} className="w-12 bg-transparent outline-none text-center" />
               </div>
            </div>
            
            <div className="relative mb-12">
              <div 
                ref={rampRef}
                onClick={handleRampClick}
                className="w-full h-10 rounded border border-gray-600 shadow-inner cursor-pointer"
                style={{ background: getGradientCss(gradStops) }}
                title="Click to add a stop"
              ></div>
              
              {gradStops.map((stop, i) => (
                <div
                  key={i}
                  className={`absolute top-full -mt-1 w-5 h-6 -ml-2.5 cursor-ew-resize z-10 flex flex-col items-center hover:scale-110 transition-transform ${activeStopIndex === i ? 'z-20' : ''}`}
                  style={{ left: `${stop.pos * 100}%` }}
                  onPointerDown={(e) => handlePointerDown(e, i)}
                  onPointerMove={(e) => handlePointerMove(e, i)}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                >
                  <div className={`w-0 h-0 border-l-[6px] border-r-[6px] border-b-[8px] border-l-transparent border-r-transparent ${activeStopIndex === i ? 'border-b-blue-400' : 'border-b-gray-400'}`}></div>
                  <div className={`w-4 h-4 rounded-sm shadow-md border-2 ${activeStopIndex === i ? 'border-blue-400' : 'border-gray-600'}`} style={{ backgroundColor: stop.color }}></div>
                </div>
              ))}
            </div>

            {gradStops[activeStopIndex] && (
              <div className="bg-gray-900 p-3 rounded-lg border border-gray-700 flex flex-wrap items-center gap-4 mb-4">
                <span className="text-sm font-semibold text-gray-400">Stop {activeStopIndex + 1}</span>
                <input type="color" value={gradStops[activeStopIndex].color} onChange={(e) => updateActiveStop('color', e.target.value)} className="w-8 h-8 rounded cursor-pointer bg-transparent" />
                <div className="flex items-center space-x-2 flex-1 min-w-[120px]">
                  <span className="text-xs text-gray-400">Pos:</span>
                  <input type="number" min="0" max="1" step="0.01" value={gradStops[activeStopIndex].pos} onChange={(e) => updateActiveStop('pos', e.target.value)} className="w-full bg-gray-800 p-1 rounded outline-none border border-gray-600 focus:border-blue-500 text-sm" />
                </div>
                {gradStops.length > 2 && (
                  <button onClick={removeActiveStop} className="text-red-400 hover:text-red-300 bg-red-900/20 px-3 py-1 rounded text-sm font-semibold border border-red-800">Delete</button>
                )}
              </div>
            )}

            <button onClick={() => store.generateGradient(gradName, gradStops, rampStopsCount)} className="w-full bg-blue-600 py-3 rounded font-semibold hover:bg-blue-500 shadow text-lg tracking-wide transition-colors">
              Add Gradient
            </button>
          </div>

          <div className="bg-gray-800 p-5 rounded-xl border border-gray-700">
            <h2 className="text-xl font-semibold mb-4">Extract from Image</h2>
            <input type="file" accept="image/*" onChange={handleImageUpload} className="w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-gray-700 file:text-white hover:file:bg-gray-600 cursor-pointer mb-4 transition-colors" />
            <canvas ref={canvasRef} className="hidden" />
            
            {imgObj && (
              <div className="space-y-4">
                <div className="relative w-full h-48 bg-gray-900 rounded flex items-center justify-center">
                  <img src={imgObj.src} style={{ filter: `brightness(${brightness}%) contrast(${contrast}%)` }} className="max-h-full max-w-full object-contain" alt="Preview" />
                </div>
                
                <div className="flex space-x-4 text-sm">
                  <label className="flex-1 flex flex-col">
                    <span className="mb-1 text-gray-400">Brightness: {brightness}%</span>
                    <input type="range" min="0" max="200" value={brightness} onChange={(e) => setBrightness(e.target.value)} className="accent-blue-500" />
                  </label>
                  <label className="flex-1 flex flex-col">
                    <span className="mb-1 text-gray-400">Contrast: {contrast}%</span>
                    <input type="range" min="0" max="200" value={contrast} onChange={(e) => setContrast(e.target.value)} className="accent-blue-500" />
                  </label>
                </div>

                <div className="flex justify-between items-center bg-gray-900 p-2 rounded border border-gray-700">
                  <div className="flex space-x-2">
                    {previewColors.map((c, i) => (
                      <div key={i} className="w-6 h-6 rounded-full border border-gray-600" title={renderValue(c.value)} style={{ backgroundColor: getCssValue(c.value) }}></div>
                    ))}
                  </div>
                  <button onClick={() => store.addBulkColors(previewColors)} className="text-sm bg-blue-600 hover:bg-blue-500 px-3 py-1 rounded font-semibold transition-colors">
                    Add to Palette
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* === RIGHT COLUMN - PREVIEW === */}
        <div className="space-y-6">
          <div className="bg-gray-800 p-5 rounded-xl border border-gray-700 min-h-[400px]">
            <h2 className="text-xl font-semibold mb-4 border-b border-gray-700 pb-2">Current Palette <span className="text-sm font-normal text-gray-400 ml-2">(Double-click names to edit)</span></h2>
            
            {store.palette.colors.length > 0 && (
              <div className="grid grid-cols-2 gap-3 mb-8">
                {store.palette.colors.map((c, i) => (
                  <div key={i} className="flex items-center space-x-3 bg-gray-900 p-2 rounded group">
                    <div className="w-8 h-8 rounded-full border border-gray-600 flex-shrink-0" style={{ backgroundColor: getCssValue(c.value) }}></div>
                    <div className="text-sm flex-1 min-w-0">
                      {editColorIdx === i ? (
                         <input 
                           autoFocus 
                           value={editColorName} 
                           onChange={(e) => setEditColorName(e.target.value)}
                           onBlur={() => { store.renameColor(i, editColorName); setEditColorIdx(null); }}
                           onKeyDown={(e) => { if (e.key === 'Enter') { store.renameColor(i, editColorName); setEditColorIdx(null); } }}
                           className="w-full bg-gray-800 p-1 rounded outline-none border border-blue-500 font-bold"
                         />
                      ) : (
                         <p className="font-bold truncate cursor-text" onDoubleClick={() => { setEditColorIdx(i); setEditColorName(c.name); }}>{c.name}</p>
                      )}
                      <p className="text-xs text-gray-400 truncate">{renderValue(c.value)}</p>
                    </div>
                    <button onClick={() => store.removeColor(i)} className="text-gray-500 hover:text-red-500 px-2 opacity-0 group-hover:opacity-100 transition-opacity">×</button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-6">
              {store.palette.gradients.map((g, i) => {
                // Ensure visual preview perfectly matches OKLAB math
                const bgStr = `linear-gradient(to right in oklab, ${g.stops.map(s => `rgb(${s.color.join(',')}) ${s.pos * 100}%`).join(', ')})`;
                return (
                  <div key={i} className="space-y-1 group relative">
                    <div className="flex justify-between items-end">
                       {editGradIdx === i ? (
                         <input 
                           autoFocus 
                           value={editGradName} 
                           onChange={(e) => setEditGradName(e.target.value)}
                           onBlur={() => { store.renameGradient(i, editGradName); setEditGradIdx(null); }}
                           onKeyDown={(e) => { if (e.key === 'Enter') { store.renameGradient(i, editGradName); setEditGradIdx(null); } }}
                           className="text-sm bg-gray-800 p-1 rounded outline-none border border-blue-500 font-bold"
                         />
                       ) : (
                         <p className="text-sm font-bold cursor-text" onDoubleClick={() => { setEditGradIdx(i); setEditGradName(g.name); }}>{g.name}</p>
                       )}
                       <button onClick={() => store.removeGradient(i)} className="text-xs text-red-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity">Remove</button>
                    </div>
                    <div className="h-10 w-full rounded border border-gray-600" style={{ background: bgStr }}></div>
                  </div>
                );
              })}
            </div>
            
            {store.palette.colors.length === 0 && store.palette.gradients.length === 0 && (
               <div className="text-center text-gray-500 italic mt-10">Palette is empty. Add colors to start.</div>
            )}
          </div>

          <div className="bg-gray-800 p-5 rounded-xl border border-gray-700">
             <div className="flex justify-between items-center mb-3">
               <h2 className="text-lg font-semibold">Recent Colors</h2>
               <button onClick={store.clearHistory} className="text-xs text-gray-400 hover:text-red-400 transition-colors">Clear History</button>
             </div>
             <div className="flex flex-wrap gap-2">
               {store.history.slice(0, 24).map((h, i) => (
                 <div key={i} className="w-8 h-8 rounded-full border border-gray-600 cursor-pointer hover:scale-110 transition-transform" title={`${h.name} - Click to add`} style={{ backgroundColor: getCssValue(h.value) }} onClick={() => store.addColor(h.name, h.value)}></div>
               ))}
               {store.history.length === 0 && <span className="text-sm text-gray-500">No history yet.</span>}
             </div>
          </div>
        </div>

      </div>
    </div>
  );
}