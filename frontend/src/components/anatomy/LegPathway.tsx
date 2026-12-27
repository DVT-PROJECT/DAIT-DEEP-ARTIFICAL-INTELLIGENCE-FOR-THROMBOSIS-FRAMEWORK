import type { Segment } from './types'

export function LegPathway({ segments, activeSegment }: {
  segments: Segment[]
  activeSegment: number
}) {
  return (
    <>
      <path d="M169 74 C185 55 230 53 258 69 L282 94 L278 137 C275 157 286 172 294 189 L300 224 L291 251 C284 271 293 300 300 321 L297 365 C294 393 308 414 303 437 L194 437 C196 411 207 386 202 363 L194 323 C187 299 185 277 187 254 L181 218 C178 194 178 175 184 154 L181 122 Z"
        fill="url(#anatomy-leg-gradient)" stroke="#687078" strokeWidth="2" />
      <path d="M179 132 C217 145 254 148 294 143" className="anatomy-landmark-line" />
      <g className={activeSegment === 0 ? 'anatomy-vessel-group is-active' : 'anatomy-vessel-group'}>
        <path d="M244 70 C248 91 258 110 280 127 C294 138 300 150 301 169" className="anatomy-vein-path" style={{ stroke: segments[0]?.color }} />
        <path d="M301 169 C302 179 300 188 297 198" className="anatomy-vein-path" style={{ stroke: segments[0]?.color }} />
        <path d="M296 152 C272 160 250 169 230 185" className="anatomy-vein-branch" />
        <path d="M298 164 C322 161 338 166 354 180" className="anatomy-vein-branch" />
      </g>
      <g className={activeSegment === 1 ? 'anatomy-vessel-group is-active' : 'anatomy-vessel-group'}>
        <path d="M297 198 C292 222 297 249 300 274 C303 294 305 312 303 331" className="anatomy-vein-path" style={{ stroke: segments[1]?.color }} />
      </g>
      <g className={activeSegment === 2 ? 'anatomy-vessel-group is-active' : 'anatomy-vessel-group'}>
        <path d="M303 331 C301 347 306 360 318 369 C326 375 333 380 338 389" className="anatomy-vein-path" style={{ stroke: segments[2]?.color }} />
      </g>
      <g className={activeSegment === 3 ? 'anatomy-vessel-group is-active' : 'anatomy-vessel-group'}>
        <path d="M318 369 C309 386 299 406 290 428 M318 369 C331 386 345 405 355 428" className="anatomy-vein-branch" style={{ stroke: segments[3]?.color }} />
      </g>
      <path d="M267 73 C272 102 286 123 317 143 C330 154 335 171 335 191 C334 225 337 259 339 287 C341 308 338 324 330 340" className="anatomy-artery-path" />
      <path d="M315 124 C292 137 267 148 244 165" className="anatomy-superficial-vein" />
      <path d="M316 156 C338 152 354 159 368 174" className="anatomy-deep-branch" />
      <ellipse cx="299" cy="252" rx="13" ry="25" className="anatomy-clot-marker" />
      <circle r="5" className="anatomy-flow-dot">
        <animateMotion dur="6s" repeatCount="indefinite" path="M244 70 C248 91 258 110 280 127 C294 138 300 150 301 169 C298 193 296 216 298 232" />
      </circle>
      <circle r="4" className="anatomy-flow-dot anatomy-flow-dot-delay">
        <animateMotion dur="6s" begin="-3s" repeatCount="indefinite" path="M244 70 C248 91 258 110 280 127 C294 138 300 150 301 169 C298 193 296 216 298 232" />
      </circle>
    </>
  )
}
