import { ImageResponse } from 'next/og';

// Ícone para iPhone/iPad (tela inicial), em PNG: mesma marca do favicon (icon.svg) e do cabeçalho.
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

const PATHS = [
  'M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5',
  'M11 19h8.203a1.83 1.83 0 0 0 1.556-.89 1.784 1.784 0 0 0 0-1.775l-1.226-2.12',
  'm14 16-3 3 3 3',
  'M8.293 13.596 7.196 9.5 3.1 10.598',
  'm9.344 5.811 1.093-1.892A1.83 1.83 0 0 1 11.985 3a1.784 1.784 0 0 1 1.546.888l3.943 6.843',
  'm13.378 9.633 4.096 1.098 1.097-4.096'
];

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #8B5CF6, #00D9FF)' }}>
        <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="#04101E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          {PATHS.map((d) => <path key={d} d={d} />)}
        </svg>
      </div>
    ),
    size
  );
}
