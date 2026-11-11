/** A small original paper-cut mascot: ByteBin's code-loving little file keeper. */
export default function ByteBuddy() {
  return (
    <svg viewBox="0 0 640 700" role="img" aria-label="ByteBin's blue code-bin mascot surrounded by repository files" className="h-full w-full overflow-visible drop-shadow-[0_22px_18px_rgba(53,47,34,.12)]">
      <defs>
        <pattern id="buddy-grain" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="3" r=".8" fill="#253448" opacity=".16" />
          <circle cx="9" cy="8" r=".7" fill="#fff7e3" opacity=".32" />
        </pattern>
      </defs>

      {/* Orbiting project cards */}
      <g stroke="#2a2924" strokeWidth="3" strokeLinejoin="round">
        <g transform="rotate(-9 158 210)">
          <rect x="52" y="133" width="164" height="113" rx="12" fill="#fff8e8" />
          <path d="M52 163h164" stroke="#d4c9af" strokeWidth="2" />
          <circle cx="69" cy="148" r="4" fill="#df7c70" stroke="none" />
          <circle cx="83" cy="148" r="4" fill="#e9c578" stroke="none" />
          <path d="m78 190-12 14 12 14M110 190l12 14-12 14M98 186l-8 38" fill="none" stroke="#6386a1" strokeWidth="5" strokeLinecap="round" />
          <text x="146" y="211" fill="#6d6d64" stroke="none" fontSize="12" fontFamily="monospace">repo.ts</text>
        </g>
        <g transform="rotate(8 487 210)">
          <rect x="410" y="120" width="160" height="119" rx="12" fill="#df8b7e" />
          <path d="M410 151h160" stroke="#bd6d63" strokeWidth="2" />
          <text x="429" y="182" fill="#fff6df" stroke="none" fontSize="12" fontFamily="monospace">A NEW IDEA</text>
          <path d="M430 199h102M430 216h74" stroke="#fff6df" strokeWidth="4" strokeLinecap="round" opacity=".75" />
        </g>
        <g transform="rotate(7 106 434)">
          <rect x="32" y="375" width="119" height="77" rx="11" fill="#e4d59b" />
          <text x="51" y="407" fill="#4b473b" stroke="none" fontSize="12" fontWeight="700" fontFamily="monospace">COMMIT</text>
          <path d="M51 424h76" stroke="#8b7950" strokeWidth="3" strokeLinecap="round" />
        </g>
        <g transform="rotate(-8 532 443)">
          <rect x="479" y="385" width="125" height="86" rx="11" fill="#d8e4cd" />
          <text x="497" y="416" fill="#405344" stroke="none" fontSize="12" fontWeight="700" fontFamily="monospace">TLUX</text>
          <path d="M498 434h82M498 449h55" stroke="#718777" strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>

      {/* Tiny sparkles and orbit marks */}
      <g fill="#d87569" stroke="#292821" strokeWidth="2.5" strokeLinejoin="round">
        <path d="m315 61 11 25 25 11-25 11-11 25-11-25-25-11 25-11z" />
        <path d="m574 310 7 16 16 7-16 7-7 16-7-16-16-7 16-7z" transform="scale(.7) translate(244 116)" />
      </g>
      <path d="M229 98h-27m250 27 20-12M174 305l-24 4m350 126 30 5" stroke="#3f4038" strokeWidth="2" strokeDasharray="3 8" strokeLinecap="round" opacity=".55" />

      {/* Backpack straps and feet */}
      <path d="M193 474c-21 22-31 64-24 102l35 15 35-35-8-86zM438 466c23 21 34 60 28 101l-37 19-36-34 10-85z" fill="#d98477" stroke="#292821" strokeWidth="5" strokeLinejoin="round" />
      <path d="M220 575c-23 5-47 15-56 31-8 15 0 27 19 29l80-1 18-14-18-37zM422 574c25 3 48 13 59 29 9 14 1 27-18 30l-80 2-19-13 17-38z" fill="#f8f1dc" stroke="#292821" strokeWidth="5" strokeLinejoin="round" />
      <path d="m176 619 89-1m197-4-88 3" stroke="#526f85" strokeWidth="7" strokeLinecap="round" />

      {/* Little side arms */}
      <path d="M156 337c-39 7-58 29-58 54 0 19 12 29 27 25l46-16zM484 331c39 7 58 29 57 54 0 19-11 29-27 25l-46-16z" fill="#7191a7" stroke="#292821" strokeWidth="5" strokeLinejoin="round" />
      <path d="M104 389c-7 5-13 12-13 20 0 10 9 16 18 12l20-11-4-21zM539 384c7 6 12 13 12 21 0 10-9 15-18 11l-20-12 5-20z" fill="#f1c884" stroke="#292821" strokeWidth="4" strokeLinejoin="round" />

      {/* File-bin body */}
      <g stroke="#292821" strokeWidth="6" strokeLinejoin="round">
        <path d="M169 237h302l31 71-16 216c-2 31-27 56-58 58l-221 2c-33 0-59-25-61-57l-16-220z" fill="#66849b" />
        <path d="m169 237 31-72h246l25 72z" fill="#e4d29b" />
        <path d="M165 231h314c16 0 29 13 29 29v20H137v-20c0-16 12-29 28-29z" fill="#df8779" />
        <path d="M169 237h302l31 71-16 216c-2 31-27 56-58 58l-221 2c-33 0-59-25-61-57l-16-220z" fill="url(#buddy-grain)" stroke="none" />

        {/* Front panel */}
        <rect x="207" y="323" width="226" height="154" rx="25" fill="#fbf4e1" />
        <path d="M207 360h226" stroke="#d8ceb7" strokeWidth="3" />
        <circle cx="230" cy="342" r="5" fill="#df8779" stroke="none" />
        <circle cx="247" cy="342" r="5" fill="#e4c16e" stroke="none" />
        <circle cx="264" cy="342" r="5" fill="#71906f" stroke="none" />
      </g>

      {/* Friendly face made from code marks */}
      <g fill="#292821">
        <ellipse cx="276" cy="407" rx="12" ry="18" />
        <ellipse cx="362" cy="407" rx="12" ry="18" />
      </g>
      <g fill="#fff8e9">
        <circle cx="280" cy="401" r="4" />
        <circle cx="366" cy="401" r="4" />
      </g>
      <path d="M302 436c9 12 25 12 34 0" fill="none" stroke="#292821" strokeWidth="5" strokeLinecap="round" />
      <path d="M256 446c7 3 13 3 18 0m92 0c6 3 12 3 18 0" fill="none" stroke="#d87569" strokeWidth="4" strokeLinecap="round" />

      {/* Sticker and nameplate */}
      <g stroke="#292821" strokeWidth="4" strokeLinejoin="round">
        <path d="m219 500 19 9 19-9v23l-19 10-19-10z" fill="#e4c16e" />
        <path d="M297 510h108" stroke="#4d6679" strokeWidth="3" strokeLinecap="round" />
        <path d="M297 522h68" stroke="#4d6679" strokeWidth="3" strokeLinecap="round" />
      </g>
      <text x="380" y="540" fill="#f8f1dc" fontSize="13" fontWeight="700" fontFamily="monospace" letterSpacing="2">BYTEBIN</text>

      {/* Hanging key tag */}
      <path d="M461 510c21 6 25 25 22 44" fill="none" stroke="#292821" strokeWidth="4" />
      <g stroke="#292821" strokeWidth="4">
        <circle cx="480" cy="571" r="35" fill="#df8779" />
        <circle cx="480" cy="571" r="24" fill="#f7e8c9" />
      </g>
      <text x="480" y="577" textAnchor="middle" fill="#292821" fontSize="18" fontWeight="800" fontFamily="monospace">&lt;/&gt;</text>

      {/* Grounding marks */}
      <ellipse cx="320" cy="645" rx="196" ry="13" fill="#574d39" opacity=".14" />
      <path d="M122 650h396" stroke="#4a4538" strokeWidth="2" strokeDasharray="2 9" opacity=".6" />
    </svg>
  );
}
