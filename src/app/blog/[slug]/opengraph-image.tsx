import { ImageResponse } from 'next/og';
import { getPost } from '@/lib/posts';

export const alt = 'Blog post by Herman Liang';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Hex equivalents of the site palette in globals.css, so the share card and
// the page agree. (The image renderer does not understand oklch.)
const BG = '#ffffff';
const INK = '#161a23';
const MUTED = '#5a6070';
const BORDER = '#e2e4e9';
const NAVY = '#1f3a6e';

export default async function OpengraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPost(slug);
  const title = post?.title ?? 'Herman Liang';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          background: BG,
          padding: 72,
          borderTop: `12px solid ${NAVY}`,
        }}
      >
        <div
          style={{
            display: 'flex',
            flex: 1,
            alignItems: 'center',
            fontSize: title.length > 70 ? 54 : 64,
            fontWeight: 700,
            color: INK,
            lineHeight: 1.2,
            letterSpacing: '-0.02em',
          }}
        >
          {title}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: `1px solid ${BORDER}`,
            paddingTop: 28,
            fontSize: 26,
            color: MUTED,
          }}
        >
          <span style={{ color: INK, fontWeight: 700 }}>Herman Liang</span>
          <span>hermanyiqunliang.com</span>
        </div>
      </div>
    ),
    size
  );
}
