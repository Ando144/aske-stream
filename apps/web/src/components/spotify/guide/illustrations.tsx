import type { ReactNode } from 'react';

/** Schematic drawings of the screens the user will see. No logos or brand marks. */
export type IllustrationId =
  | 'more'
  | 'menu'
  | 'shareSheet'
  | 'paste'
  | 'public'
  | 'website'
  | 'login'
  | 'exportList'
  | 'savedFile'
  | 'pickFile'
  | 'tmmWebsite'
  | 'tmmLogin'
  | 'transfer';

/** Pointing ring over the thing to tap. */
function Tap({ x, y }: { x: number; y: number }) {
  return (
    <g className="sp-ill-tap">
      <circle cx={x} cy={y} r={15} />
      <circle cx={x} cy={y} r={6} />
    </g>
  );
}

function Phone({ children }: { children: ReactNode }) {
  return (
    <>
      <rect className="sp-ill-frame" x={62} y={4} width={116} height={192} rx={18} />
      <rect className="sp-ill-line" x={103} y={12} width={34} height={5} rx={2.5} />
      {children}
    </>
  );
}

function Browser({ site = 'exportify.app', children }: { site?: string; children: ReactNode }) {
  return (
    <>
      <rect className="sp-ill-frame" x={14} y={14} width={212} height={172} rx={14} />
      <rect className="sp-ill-soft" x={28} y={26} width={184} height={22} rx={11} />
      <text className="sp-ill-text" x={120} y={41}>
        {site}
      </text>
      {children}
    </>
  );
}

function Label({ x, y, text }: { x: number; y: number; text?: string }) {
  return (
    <text className="sp-ill-text on" x={x} y={y}>
      {text}
    </text>
  );
}

function More() {
  return (
    <Phone>
      <rect className="sp-ill-soft" x={88} y={28} width={64} height={64} rx={10} />
      <path className="sp-ill-icon" d="M112 74V48l20-5v24M112 74h-8M132 67h-8" />
      <rect className="sp-ill-line" x={78} y={104} width={60} height={7} rx={3.5} />
      <g className="sp-ill-dots">
        <circle cx={142} cy={131} r={3} />
        <circle cx={152} cy={131} r={3} />
        <circle cx={162} cy={131} r={3} />
      </g>
      <rect className="sp-ill-line" x={78} y={158} width={84} height={6} rx={3} />
      <rect className="sp-ill-line" x={78} y={174} width={70} height={6} rx={3} />
      <Tap x={152} y={131} />
    </Phone>
  );
}

function Menu({ label }: { label?: string }) {
  return (
    <Phone>
      <rect className="sp-ill-soft" x={70} y={58} width={100} height={130} rx={12} />
      <rect className="sp-ill-line" x={82} y={76} width={66} height={6} rx={3} />
      <rect className="sp-ill-accent" x={74} y={96} width={92} height={32} rx={10} />
      <Label x={120} y={116} text={label} />
      <rect className="sp-ill-line" x={82} y={144} width={56} height={6} rx={3} />
      <rect className="sp-ill-line" x={82} y={166} width={72} height={6} rx={3} />
      <Tap x={162} y={126} />
    </Phone>
  );
}

function ShareSheet({ label }: { label?: string }) {
  return (
    <Phone>
      <rect className="sp-ill-soft" x={70} y={78} width={100} height={110} rx={12} />
      <circle className="sp-ill-line" cx={93} cy={106} r={13} />
      <circle className="sp-ill-line" cx={147} cy={106} r={13} />
      <circle className="sp-ill-line" cx={120} cy={106} r={13} />
      <rect className="sp-ill-accent" x={74} y={136} width={92} height={34} rx={10} />
      <Label x={120} y={157} text={label} />
      <Tap x={160} y={170} />
    </Phone>
  );
}

function Paste({ label }: { label?: string }) {
  return (
    <Phone>
      <circle className="sp-ill-soft" cx={120} cy={66} r={32} />
      <path className="sp-ill-icon" d="M105 66l11 11 20-23" />
      <rect className="sp-ill-soft" x={74} y={118} width={92} height={22} rx={8} />
      <text className="sp-ill-text" x={120} y={133}>
        https://…
      </text>
      <rect className="sp-ill-accent" x={74} y={150} width={92} height={28} rx={14} />
      <Label x={120} y={168} text={label} />
    </Phone>
  );
}

function Public() {
  return (
    <Phone>
      <circle className="sp-ill-soft" cx={120} cy={92} r={46} />
      <path
        className="sp-ill-icon"
        d="M84 92h72M120 56c-22 20-22 52 0 72M120 56c22 20 22 52 0 72M120 56a36 36 0 1 0 0 72a36 36 0 1 0 0-72"
      />
      <circle className="sp-ill-accent" cx={151} cy={155} r={19} />
      <path className="sp-ill-icon on" d="M142 155l7 7 12-14" />
    </Phone>
  );
}

function Website({ site }: { site?: string }) {
  return (
    <Browser site={site}>
      <rect className="sp-ill-line" x={70} y={74} width={100} height={9} rx={4.5} />
      <rect className="sp-ill-line" x={88} y={94} width={64} height={7} rx={3.5} />
      <rect className="sp-ill-accent" x={66} y={122} width={108} height={36} rx={18} />
      <path className="sp-ill-icon on" d="M105 140h28M123 130l10 10-10 10" />
      <Tap x={171} y={154} />
    </Browser>
  );
}

function Login({ site }: { site?: string }) {
  return (
    <Browser site={site}>
      <circle className="sp-ill-soft" cx={120} cy={82} r={24} />
      <path
        className="sp-ill-icon"
        d="M120 80a9 9 0 1 0 0-18a9 9 0 0 0 0 18M104 98c3-16 29-16 32 0"
      />
      <rect className="sp-ill-line" x={66} y={118} width={108} height={16} rx={8} />
      <rect className="sp-ill-accent" x={66} y={144} width={108} height={28} rx={14} />
      <path className="sp-ill-icon on" d="M105 158h28M123 149l10 9-10 9" />
      <Tap x={174} y={169} />
    </Browser>
  );
}

function ExportList({ label }: { label?: string }) {
  return (
    <Browser>
      <rect className="sp-ill-soft" x={28} y={62} width={184} height={46} rx={10} />
      {label ? (
        <text className="sp-ill-text start" x={38} y={89}>
          {label}
        </text>
      ) : (
        <rect className="sp-ill-line" x={38} y={82} width={74} height={7} rx={3.5} />
      )}
      <rect className="sp-ill-accent" x={136} y={70} width={68} height={30} rx={15} />
      <Label x={170} y={90} text="Export" />
      <rect className="sp-ill-line" x={38} y={131} width={80} height={7} rx={3.5} />
      <rect className="sp-ill-line" x={142} y={127} width={58} height={16} rx={8} />
      <rect className="sp-ill-line" x={38} y={161} width={66} height={7} rx={3.5} />
      <rect className="sp-ill-line" x={142} y={157} width={58} height={16} rx={8} />
      <Tap x={194} y={103} />
    </Browser>
  );
}

function SavedFile({ label }: { label?: string }) {
  return (
    <Phone>
      <path className="sp-ill-soft" d="M76 60h32l10 12h46v78H76z" />
      <path className="sp-ill-accent" d="M97 82h32l15 15v44H97z" />
      <path className="sp-ill-icon on" d="M120 97v28M109 115l11 11 11-11" />
      <text className="sp-ill-text" x={120} y={174}>
        {label}
      </text>
    </Phone>
  );
}

function PickFile({ label }: { label?: string }) {
  return (
    <Phone>
      <path className="sp-ill-soft" d="M97 40h32l17 17v55H97z" />
      <path className="sp-ill-icon" d="M110 72h24M110 85h24M110 98h15" />
      <rect className="sp-ill-accent" x={70} y={136} width={100} height={34} rx={17} />
      <Label x={120} y={157} text={label} />
      <Tap x={165} y={172} />
    </Phone>
  );
}

function Transfer() {
  return (
    <Browser site={TUNEMYMUSIC_SITE}>
      <circle className="sp-ill-soft" cx={66} cy={117} r={32} />
      <path className="sp-ill-icon" d="M62 131v-28l18-5v26M62 131h-8M80 124h-8" />
      <path className="sp-ill-icon" d="M108 117h25M123 107l10 10-10 10" />
      <circle className="sp-ill-accent" cx={175} cy={117} r={32} />
      <path className="sp-ill-icon on" d="M165 100v34l27-17z" />
    </Browser>
  );
}

const TUNEMYMUSIC_SITE = 'tunemymusic.com';

const SCENES: Record<IllustrationId, (props: { label?: string }) => ReactNode> = {
  more: More,
  menu: Menu,
  shareSheet: ShareSheet,
  paste: Paste,
  public: Public,
  website: () => <Website />,
  login: () => <Login />,
  exportList: ExportList,
  savedFile: SavedFile,
  pickFile: PickFile,
  tmmWebsite: () => <Website site={TUNEMYMUSIC_SITE} />,
  tmmLogin: () => <Login site={TUNEMYMUSIC_SITE} />,
  transfer: Transfer,
};

/** Decorative: the sentence under each drawing already says the same thing. */
export function Illustration({ id, label }: { id: IllustrationId; label?: string }) {
  const Scene = SCENES[id];
  return (
    <svg className="sp-ill" viewBox="0 0 240 200" aria-hidden focusable="false">
      <Scene label={label} />
    </svg>
  );
}
