import { GoogleGenAI, Type } from '@google/genai';

const ROLES = [
  'Atmosphere',
  'Midtone',
  'Deep Shadow',
  'Warm Light',
  'Highlight',
  'Accent',
  'Secondary',
  'Soft Tint',
  'Muted Tone',
  'Deep Accent',
  'Rim Light',
  'Glaze',
];

const MOCK_RECIPES = [
  {
    keywords: ['monsoon', 'mumbai', 'tungsten', 'asphalt', 'rain', 'night'],
    recipe: {
      title: 'Monsoon Tungsten & Wet Asphalt',
      artDirectionNote:
        'Contrast slick, rain-darkened slate reflections with pools of incandescent amber spilling from roadside tea stalls. Lay down broad, wet-edged watercolor washes first, then flick crisp specular highlights across puddle ripples.',
      palette: [
        { hex: '#1C2836', name: 'Monsoon Slate', role: 'Atmosphere' },
        { hex: '#384D5E', name: 'Wet Asphalt', role: 'Midtone' },
        { hex: '#0C1118', name: 'Midnight Drain', role: 'Deep Shadow' },
        { hex: '#F29F3D', name: 'Tungsten Stall', role: 'Warm Light' },
        { hex: '#FFF0C2', name: 'Raindrop Glint', role: 'Highlight' },
        { hex: '#3EE6C8', name: 'Rickshaw Teal', role: 'Accent' },
      ],
      brush: {
        name: 'Wet Asphalt Wash',
        category: 'Watercolor',
        stabilization: 32,
        spacing: 6,
        taper: 55,
        opacity: 76,
        flow: 68,
        grainType: 'watercolor',
        grainScale: 58,
        grainContrast: 54,
      },
    },
  },
  {
    keywords: ['gouache', 'botanical', 'sketch', 'dry', 'leaf', 'floral'],
    recipe: {
      title: 'Dry Gouache Botanical Study',
      artDirectionNote:
        'Keep the paper tooth breathing through opaque sage and ochre strokes, letting warm sunlight graze the curled leaf edges. Drag a high-contrast charcoal-textured gouache brush with minimal flow for crisp botanical veins.',
      palette: [
        { hex: '#D8D2C5', name: 'Warm Cotton', role: 'Atmosphere' },
        { hex: '#7A8C6E', name: 'Pressed Sage', role: 'Midtone' },
        { hex: '#283325', name: 'Forest Umber', role: 'Deep Shadow' },
        { hex: '#D4A359', name: 'Ochre Pollen', role: 'Warm Light' },
        { hex: '#F7F3E8', name: 'Chalk Petal', role: 'Highlight' },
        { hex: '#C95B4B', name: 'Terracotta Bud', role: 'Accent' },
      ],
      brush: {
        name: 'Dry Bristle Gouache',
        category: 'Gouache',
        stabilization: 40,
        spacing: 11,
        taper: 64,
        opacity: 88,
        flow: 74,
        grainType: 'charcoal',
        grainScale: 62,
        grainContrast: 78,
      },
    },
  },
  {
    keywords: ['blade runner', 'neon', 'chrome', 'cyber', 'sci-fi'],
    recipe: {
      title: 'Neon Rain on Brushed Chrome',
      artDirectionNote:
        'Anchor the composition in near-black obsidian chrome so electric cyan and magenta signage slice cleanly across wet surfaces. Use a razor-sharp ink nib with halftone grain for atmospheric mist and lens bloom.',
      palette: [
        { hex: '#14192B', name: 'Smog Indigo', role: 'Atmosphere' },
        { hex: '#2C3854', name: 'Brushed Steel', role: 'Midtone' },
        { hex: '#08090F', name: 'Obsidian Void', role: 'Deep Shadow' },
        { hex: '#FF3E8A', name: 'Arcade Magenta', role: 'Warm Light' },
        { hex: '#E3FBFF', name: 'Arc Flash', role: 'Highlight' },
        { hex: '#00F0FF', name: 'Hologram Cyan', role: 'Accent' },
      ],
      brush: {
        name: 'Chrome Halftone Nib',
        category: 'Ink',
        stabilization: 72,
        spacing: 5,
        taper: 82,
        opacity: 96,
        flow: 90,
        grainType: 'halftone',
        grainScale: 34,
        grainContrast: 84,
      },
    },
  },
  {
    keywords: ['nordic', 'winter', 'fjord', 'snow', 'dusk', 'ice'],
    recipe: {
      title: 'Nordic Fjord Blue Hour',
      artDirectionNote:
        'Let glacial periwinkle dominate the midtones while a single band of rose-gold alpenglow kisses the highest ridge. Blend heavy oil strokes with canvas tooth to capture crisp snowdrifts against still, dark water.',
      palette: [
        { hex: '#49617D', name: 'Fjord Mist', role: 'Atmosphere' },
        { hex: '#7C93AD', name: 'Glacial Slate', role: 'Midtone' },
        { hex: '#111926', name: 'Abyssal Pine', role: 'Deep Shadow' },
        { hex: '#E89D86', name: 'Alpenglow Rose', role: 'Warm Light' },
        { hex: '#F0F5FA', name: 'Fresh Powder', role: 'Highlight' },
        { hex: '#59C3C3', name: 'Iceberg Core', role: 'Accent' },
      ],
      brush: {
        name: 'Nordic Impasto Oil',
        category: 'Oil',
        stabilization: 36,
        spacing: 9,
        taper: 38,
        opacity: 94,
        flow: 82,
        grainType: 'canvas',
        grainScale: 52,
        grainContrast: 66,
      },
    },
  },
];

function buildMockRecipe(prompt, lockedColors = []) {
  const lower = (prompt || '').toLowerCase();
  const matched =
    MOCK_RECIPES.find((entry) => entry.keywords.some((kw) => lower.includes(kw))) ||
    {
      recipe: {
        title: prompt ? prompt.slice(0, 42) : 'Atmospheric Studio Study',
        artDirectionNote:
          'Balance cool atmospheric depth against a focused warm key light to carve clear three-dimensional form. Build texture gradually with a tapered painterly stroke that preserves expressive edge contrast.',
        palette: [
          { hex: '#263042', name: 'Deep Horizon', role: 'Atmosphere' },
          { hex: '#52627A', name: 'Slate Midtone', role: 'Midtone' },
          { hex: '#10131A', name: 'Charcoal Core', role: 'Deep Shadow' },
          { hex: '#E5955D', name: 'Amber Key', role: 'Warm Light' },
          { hex: '#FAF0DC', name: 'Specular Cream', role: 'Highlight' },
          { hex: '#63B8A6', name: 'Mineral Verdigris', role: 'Accent' },
        ],
        brush: {
          name: 'Studio Charcoal Taper',
          category: 'Charcoal',
          stabilization: 45,
          spacing: 8,
          taper: 60,
          opacity: 88,
          flow: 78,
          grainType: 'charcoal',
          grainScale: 48,
          grainContrast: 68,
        },
      },
    };

  const palette = matched.recipe.palette.map((c, idx) => {
    const locked = lockedColors.find((l) => l.index === idx);
    return locked
      ? { hex: locked.hex, name: locked.name, role: locked.role }
      : c;
  });

  return {
    ...matched.recipe,
    palette,
    isMock: true,
  };
}

const STUDIO_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    artDirectionNote: { type: Type.STRING },
    palette: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          hex: { type: Type.STRING },
          name: { type: Type.STRING },
          role: {
            type: Type.STRING,
            enum: ROLES,
          },
        },
        required: ['hex', 'name', 'role'],
      },
    },
    brush: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        category: {
          type: Type.STRING,
          enum: ['Ink', 'Charcoal', 'Gouache', 'Watercolor', 'Oil'],
        },
        stabilization: { type: Type.INTEGER },
        spacing: { type: Type.INTEGER },
        taper: { type: Type.INTEGER },
        opacity: { type: Type.INTEGER },
        flow: { type: Type.INTEGER },
        grainType: {
          type: Type.STRING,
          enum: ['charcoal', 'watercolor', 'halftone', 'canvas', 'splatter'],
        },
        grainScale: { type: Type.INTEGER },
        grainContrast: { type: Type.INTEGER },
        scatter: { type: Type.INTEGER },
      },
      required: [
        'name',
        'category',
        'stabilization',
        'spacing',
        'taper',
        'opacity',
        'flow',
        'grainType',
        'grainScale',
        'grainContrast',
      ],
    },
    canvasBackground: { type: Type.STRING },
  },
  required: ['title', 'artDirectionNote', 'palette', 'brush', 'canvasBackground'],
};

const BRUSH_ONLY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    brush: STUDIO_SCHEMA.properties.brush,
  },
  required: ['brush'],
};

const clamp = (val, min, max) => Math.max(min, Math.min(max, Math.round(Number(val) || min)));

export default async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const {
    mode = 'studio',
    prompt = '',
    vibe = 'auto',
    swatchCount = 6,
    imageBase64 = null,
    lockedColors = [],
  } = body;
  const targetCount = clamp(swatchCount, 2, 12);

  if (!prompt.trim() && !imageBase64) {
    return new Response(
      JSON.stringify({ error: 'Provide a prompt or reference image.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Clean local fallback ONLY when running without Netlify AI Gateway environment
  if (!process.env.GEMINI_API_KEY) {
    const mock = buildMockRecipe(prompt, lockedColors);
    return new Response(JSON.stringify(mock), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    // Zero-config Netlify AI Gateway initialization
    const ai = new GoogleGenAI({});

    if (mode === 'brush') {
      const brushResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          {
            role: 'user',
            parts: [{ text: `Design a digital illustration brush for: ${prompt.trim()}` }],
          },
        ],
        config: {
          systemInstruction: `You are a Digital Brush Engineer. Design a single bespoke digital brush matching the user's description.
Return JSON with a "brush" object:
- name, category (Ink|Charcoal|Gouache|Watercolor|Oil), stabilization (0-100), spacing (1-50), taper (0-100), opacity (10-100), flow (10-100), grainType (charcoal|watercolor|halftone|canvas|splatter), grainScale (10-100), grainContrast (10-100), scatter (0-100, use 55-85 for splatter/spray brushes).`,
          responseMimeType: 'application/json',
          responseSchema: BRUSH_ONLY_SCHEMA,
          temperature: 0.7,
        },
      });
      const parsedBrush = JSON.parse(brushResponse.text);
      const b = parsedBrush.brush || {};
      return new Response(
        JSON.stringify({
          brush: {
            name: b.name || prompt.trim().slice(0, 28) || 'Custom Brush',
            category: ['Ink', 'Charcoal', 'Gouache', 'Watercolor', 'Oil'].includes(b.category)
              ? b.category
              : 'Gouache',
            stabilization: clamp(b.stabilization, 0, 100),
            spacing: clamp(b.spacing, 1, 50),
            taper: clamp(b.taper, 0, 100),
            opacity: clamp(b.opacity, 10, 100),
            flow: clamp(b.flow, 10, 100),
            grainType: ['charcoal', 'watercolor', 'halftone', 'canvas', 'splatter'].includes(
              b.grainType
            )
              ? b.grainType
              : 'canvas',
            grainScale: clamp(b.grainScale, 10, 100),
            grainContrast: clamp(b.grainContrast, 10, 100),
            scatter: clamp(b.scatter ?? (b.grainType === 'splatter' ? 65 : 0), 0, 100),
          },
          isMock: false,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const lockedInstructions =
      lockedColors.length > 0
        ? `\nLocked palette slots that MUST remain unchanged:\n${lockedColors
            .map((c) => `- Slot ${c.index} (${c.role}): ${c.hex} ("${c.name}")`)
            .join('\n')}\nHarmonize all other unlocked slots around these locked colors.`
        : '';

    const VIBE_GUIDES = {
      auto: 'Choose a fresh, non-generic color harmony tailored strictly to the prompt. Do NOT default to dark navy + orange unless the prompt specifically asks for it.',
      pastel: 'STRICT VIBE: Soft Pastel. ALL 6 swatches MUST be luminous, airy pastel tints (lightness 75% to 94%, low-to-medium saturation, zero muddy blacks or dark navies). Set canvasBackground to "#121318" so pastels pop.',
      'hyper-pop': 'STRICT VIBE: Hyper-Pop. Output bold, high-chroma pop-art colors (80% to 100% saturation, punchy complementary primaries and electric accents). Set canvasBackground to "#F7F5F0" or "#121318" for maximum contrast.',
      'neon-cyber': 'STRICT VIBE: Neon Cyber. Use electric magenta, cyan, acid lime, and deep ultraviolet. Set canvasBackground to "#F7F5F0" for stark contrast.',
      cinematic: 'STRICT VIBE: Cinematic. Use rich filmic shadow-to-highlight contrast with deep atmospheric shadows and focused key light. Set canvasBackground to "#F7F5F0".',
      'warm-vintage': 'STRICT VIBE: Warm Vintage. Use sun-bleached retro paper, terracotta, mustard, and olive tones. Set canvasBackground to "#121318" or "#F7F5F0" for high contrast.',
    };

    const vibeGuide = VIBE_GUIDES[vibe] || VIBE_GUIDES.auto;

    const systemInstruction = `You are a master Art Director, Colorist, and Digital Brush Engineer for digital illustrators.
Analyze the user's mood, scene, or reference image (lighting temperature, shadow-to-highlight ratio, and surface texture).
Do NOT default to dark navy + orange unless the prompt or vibe asks for it.
${vibeGuide}
Return a cohesive ${targetCount}-color painterly palette in exact role order: ${ROLES.slice(0, targetCount).join(', ')}.
Return canvasBackground as a #RRGGBB hex that contrasts dramatically with the 6 swatches (e.g. "#121318" for bright/pastel palettes, "#F7F5F0" for dark/neon palettes).
Design a bespoke digital brush with tactile parameters:
- stabilization (0-100)
- spacing (1-50)
- taper (0-100)
- opacity (10-100)
- flow (10-100)
- grainType: one of charcoal, watercolor, halftone, canvas, splatter
- grainScale (10-100)
- grainContrast (10-100)
Keep artDirectionNote to exactly 2 evocative, actionable sentences on lighting and brushwork.${lockedInstructions}`;

    const parts = [];
    if (imageBase64) {
      const match = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      const mimeType = match ? match[1] : 'image/jpeg';
      const data = match ? match[2] : imageBase64;
      parts.push({
        inlineData: { mimeType, data },
      });
    }

    parts.push({
      text:
        prompt.trim() ||
        'Analyze this reference image’s lighting temperature, shadow-to-highlight ratio, and surface texture to create a studio palette and brush.',
    });

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: STUDIO_SCHEMA,
        temperature: 0.75,
      },
    });

    const parsed = JSON.parse(response.text);

    // Ensure exact targetCount roles and enforce locked colors + clamped brush bounds
    const normalizedPalette = ROLES.slice(0, targetCount).map((role, idx) => {
      const locked = lockedColors.find((l) => l.index === idx);
      if (locked) {
        return { hex: locked.hex, name: locked.name, role };
      }
      const item = parsed.palette?.[idx] || {};
      const hex = /^#[0-9A-Fa-f]{6}$/.test(item.hex || '')
        ? item.hex.toUpperCase()
        : '#8892A0';
      return {
        hex,
        name: item.name || role,
        role,
      };
    });

    const b = parsed.brush || {};
    const normalizedBrush = {
      name: b.name || 'Studio Brush',
      category: ['Ink', 'Charcoal', 'Gouache', 'Watercolor', 'Oil'].includes(b.category)
        ? b.category
        : 'Gouache',
      stabilization: clamp(b.stabilization, 0, 100),
      spacing: clamp(b.spacing, 1, 50),
      taper: clamp(b.taper, 0, 100),
      opacity: clamp(b.opacity, 10, 100),
      flow: clamp(b.flow, 10, 100),
      grainType: ['charcoal', 'watercolor', 'halftone', 'canvas', 'splatter'].includes(
        b.grainType
      )
        ? b.grainType
        : 'canvas',
      grainScale: clamp(b.grainScale, 10, 100),
      grainContrast: clamp(b.grainContrast, 10, 100),
    };

    const canvasBackground = /^#[0-9A-Fa-f]{6}$/.test(parsed.canvasBackground || '')
      ? parsed.canvasBackground.toUpperCase()
      : vibe === 'pastel'
        ? '#121318'
        : '#F7F5F0';

    return new Response(
      JSON.stringify({
        title: parsed.title || 'Studio Mood Board',
        artDirectionNote: parsed.artDirectionNote || '',
        palette: normalizedPalette,
        brush: normalizedBrush,
        canvasBackground,
        isMock: false,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    console.error('Netlify AI Gateway error:', err);
    return new Response(
      JSON.stringify({
        error: 'Failed to generate studio recipe via Netlify AI Gateway.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
