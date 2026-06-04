import { create } from 'zustand';
import chroma from 'chroma-js';

const loadHistory = () => {
  try {
    const data = localStorage.getItem('palette_history');
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

export const usePaletteStore = create((set, get) => ({
  palette: { colors: [], gradients: [] },
  history: loadHistory(),

  // 1. Add Color
  addColor: (name, hexOrRgb) => set((state) => {
    const isDuplicate = state.palette.colors.some(
      (c) => c.name === name && JSON.stringify(c.value) === JSON.stringify(hexOrRgb)
    );
    if (isDuplicate) return state;

    const newColor = { name, value: hexOrRgb };
    const filteredHistory = state.history.filter(h => JSON.stringify(h.value) !== JSON.stringify(hexOrRgb));
    const newHistory = [newColor, ...filteredHistory].slice(0, 50);
    localStorage.setItem('palette_history', JSON.stringify(newHistory));
    
    return {
      palette: { ...state.palette, colors: [...state.palette.colors, newColor] },
      history: newHistory
    };
  }),

  // Add Bulk Colors
  addBulkColors: (colorsArray) => set((state) => {
    let currentColors = [...state.palette.colors];
    colorsArray.forEach((newC) => {
      const isDup = currentColors.some(c => c.name === newC.name && JSON.stringify(c.value) === JSON.stringify(newC.value));
      if (!isDup) currentColors.push(newC);
    });
    return { palette: { ...state.palette, colors: currentColors } };
  }),

  // 2. Generate OKLAB Gradient
  generateGradient: (name, inputStops, numStops = 10) => set((state) => {
    const sortedStops = [...inputStops].sort((a, b) => a.pos - b.pos);
    const colors = sortedStops.map(s => s.color);
    const domains = sortedStops.map(s => s.pos);

    if (colors.length < 2) return state;

    // Switched interpolation mode to 'oklab' for perceptually uniform blending
    const scale = chroma.scale(colors).domain(domains).mode('oklab');
    const finalStops = [];
    
    for (let i = 0; i < numStops; i++) {
      const pos = parseFloat((i / (numStops - 1)).toFixed(3));
      const color = scale(pos).rgb().map(Math.round); 
      finalStops.push({ pos, color });
    }

    const newGradient = { name, stops: finalStops };
    return {
      palette: { ...state.palette, gradients: [...state.palette.gradients, newGradient] }
    };
  }),

  // 3. Removals and Resets
  removeColor: (index) => set((state) => ({
    palette: { ...state.palette, colors: state.palette.colors.filter((_, i) => i !== index) }
  })),

  removeGradient: (index) => set((state) => ({
    palette: { ...state.palette, gradients: state.palette.gradients.filter((_, i) => i !== index) }
  })),

  resetPalette: () => set({ palette: { colors: [], gradients: [] } }),

  clearHistory: () => {
    localStorage.removeItem('palette_history');
    set({ history: [] });
  },

  // 4. Inline Renaming
  renameColor: (index, newName) => set((state) => {
    const newColors = [...state.palette.colors];
    newColors[index].name = newName;
    return { palette: { ...state.palette, colors: newColors } };
  }),

  renameGradient: (index, newName) => set((state) => {
    const newGradients = [...state.palette.gradients];
    newGradients[index].name = newName;
    return { palette: { ...state.palette, gradients: newGradients } };
  }),

  // 5. Export JSON
  exportJSON: () => {
    const { palette } = get();
    const jsonString = JSON.stringify(palette, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "team-palette.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}));