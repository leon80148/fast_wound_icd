<script setup lang="ts">
import { computed, useId } from 'vue'

// Draw in a fixed anatomical coordinate system shared by the labels in TraumaMap.
// The fingers and toes reuse outlines with different proportions.
const props = defineProps<{
  back: boolean
  detail: string
  selected: string
  hovered: string
}>()
const uid = useId()
const gradients = {
  limb: ['#a9bfd0', '#c6d9e6', '#e2eef4', '#d1e2ec', '#9fb9cb'],
  body: ['#a3bfd1', '#c4d9e6', '#dae9f2', '#c7dbe8', '#a3bfd1'],
  head: ['#b3c9da', '#e2eef4', '#d6e5ef', '#aac3d4'],
  arm: ['#a9bfd0', '#c9dde9', '#e2eff6', '#bdd3e2', '#98b5c9'],
  detail: ['#b2c9d7', '#cedfe9', '#eef5f9', '#ccdaea', '#b4cbd9'],
  hover: ['#73bcb7', '#ccf6ec', '#80d6c9'],
  active: ['#006e67', '#20a99c', '#007568'],
}
const fingers = {
  little_finger: 'translate(76 282) rotate(-16) scale(0.88 0.75)',
  ring_finger: 'translate(128 255) rotate(-8) scale(0.94 0.96)',
  middle_finger: 'translate(178 246) rotate(0) scale(1 1.065)',
  index_finger: 'translate(228 248) rotate(7) scale(1.04 0.91)',
}
const toes = [
  'translate(55 374) rotate(-3) scale(0.8 0.82)',
  'translate(99 397) rotate(-2) scale(0.9 0.96)',
  'translate(152 415) rotate(0) scale(0.95 1.08)',
  'translate(216 435) rotate(1) scale(1.067 1.17)',
  'translate(303 438) rotate(0) scale(1.533 1.28)',
]
const detailSide = computed(() => props.detail.startsWith('left_') ? 'left' : 'right')
const mirror = 'translate(400 0) scale(-1 1)'

function part(id: string, paint: keyof typeof gradients = 'detail') {
  const selected = id === props.selected
  const hovered = id === props.hovered
  const color = selected ? 'active' : hovered ? 'hover' : paint
  return {
    'data-part': id,
    class: { selected, hovered },
    fill: 'url(#' + uid + '-' + color + ')',
  }
}
</script>

<template>
  <svg aria-hidden="true" viewBox="0 0 400 600">
    <defs>
      <linearGradient
        v-for="(colors, name) in gradients"
        :id="uid + '-' + name"
        :key="name"
        :x2="name === 'arm' ? '75%' : '100%'"
        :y2="name === 'arm' ? '35%' : '0%'"
      >
        <stop
          v-for="(color, index) in colors"
          :key="index"
          :offset="index / (colors.length - 1)"
          :stop-color="color"
        />
      </linearGradient>
    </defs>
    <g v-if="!detail" class="body">
      <path v-bind="part('neck', 'body')" d="M182 60 L218 60 C217 75 215 83 223 90 Q230 96 238 100 Q200 124 162 100 Q170 96 177 90 C185 83 183 75 182 60Z" />
      <path v-bind="part('@torso', 'body')" d="M162 100 Q200 116 238 100 C254 104 265 122 257 143 C254 166 245 183 245 195 Q242 208 247 224 Q200 245 153 224 Q158 208 155 195 C155 183 146 166 143 143 C135 122 146 104 162 100Z" />
      <path v-bind="part('@pelvis', 'body')" d="M153 224 Q200 245 247 224 Q253 239 256 249 C233 258 217 277 209 302 L191 302 C183 277 167 258 144 249 Q147 239 153 224Z" />
      <g
        v-for="(side, i) in (back ? ['left', 'right'] : ['right', 'left'])"
        :key="side"
        :transform="i ? mirror : undefined"
      >
        <path v-bind="part(side + '_shoulder', 'arm')" d="M162 100 Q154 96 137 101 C120 105 116 123 110 141 Q128 138 143 151 L143 143 Q140 118 162 100Z" />
        <path v-bind="part(side + '_upper_arm', 'arm')" d="M110 141 Q105 149 102 164 Q98 181 91 191 Q104 191 119 203 Q121 193 130 182 Q137 174 143 151 Q128 138 110 141Z" />
        <path v-bind="part(side + '_elbow', 'arm')" d="M91 191 L84 202 L80 211 Q94 210 109 224 L119 203 Q104 191 91 191Z" />
        <path v-bind="part(side + '_forearm', 'arm')" d="M80 211 Q73 218 67 240 Q59 265 54 276 Q62 277 75 285 C82 270 105 247 109 224 Q94 210 80 211Z" />
        <path v-bind="part(side + '_wrist', 'arm')" d="M54 276 L47 292 Q58 295 66 303 L75 285 Q62 277 54 276Z" />
        <path v-bind="part('@' + side + '_hand', 'arm')" d="M47 292 C41 297 37 298 33 301 Q29 304 21 309 C17 314 25 316 34 310 Q33 316 20 337 C18 342 23 342 26 338 L36 323 L24 346 C23 350 28 352 31 347 L43 326 L34 347 C33 352 39 352 41 347 L50 328 L46 341 C45 345 49 346 51 343 L60 325 Q64 317 66 303 Q58 295 47 292Z" />
        <path v-bind="part(side + '_hip', 'limb')" d="M144 249 C139 260 135 275 134 290 Q169 284 198 315 L200 302 L191 302 C183 277 167 258 144 249Z" />
        <path v-bind="part(side + '_thigh', 'limb')" d="M134 290 C127 323 130 342 130 367 Q131 390 129 410 Q147 417 170 413 C170 402 176 390 181 376 Q193 348 198 315 Q169 284 134 290Z" />
        <path v-bind="part(side + '_knee', 'limb')" d="M129 410 Q124 419 127 431 L125 446 Q148 451 166 451 Q166 441 170 433 Q173 424 170 413 Q147 417 129 410Z" />
        <path v-bind="part(side + '_lower_leg', 'limb')" d="M125 446 C115 475 125 500 124 539 Q136 543 148 541 Q148 522 158 503 Q167 483 166 451 Q148 451 125 446Z" />
        <path v-bind="part(side + '_ankle', 'limb')" d="M124 539 L122 546 Q120 551 121 554 L118 560 Q130 568 145 567 Q149 561 147 554 L148 541 Q136 543 124 539Z" />
        <path v-bind="part('@' + side + '_foot', 'limb')" :d="back ? 'M118 560 Q130 568 145 567 Q148 573 143 585 C139 595 121 593 117 588 Q108 590 101 585 Q95 583 97 579 Q111 571 118 560Z' : 'M118 560 Q130 568 145 567 Q142 570 143 576 Q143 582 138 587 Q134 598 126 592 Q120 595 116 590 Q111 593 108 588 Q104 590 101 586 Q97 586 96 582 L98 578 Q110 571 118 560Z'" />
        <path class="light" d="M117 135 Q124 104 143 106 Q129 122 117 135 M107 176 Q112 146 126 149 Q125 165 107 176 M73 247 Q79 217 93 219 Q84 225 73 247 M141 310 C139 332 149 364 159 370 C167 354 151 332 141 310 M137 420 Q140 431 148 430 Q154 426 154 420Z M139 453 Q131 478 135 517 Q144 462 139 453" />
        <path class="shade" d="M109 138 Q137 128 147 105 Q137 122 143 149 Q129 137 109 138 M140 154 Q139 173 117 195 Q133 167 140 154 M104 225 Q100 245 76 274 Q90 244 104 225 M189 309 Q169 300 155 298 Q176 323 176 369 Q189 337 189 309 M128 433 Q155 451 166 423 Q158 442 165 449 Q147 445 128 433 M163 457 Q157 490 146 509 Q164 495 163 457" />
        <path class="detail" :d="back ? 'M133 106 Q120 120 117 136 M136 152 Q125 164 123 180 M113 155 Q102 186 104 195 M87 206 Q95 202 106 211 M96 214 Q87 230 73 265 M66 284 L63 293 M52 304 Q53 316 48 322 M44 300 L39 317 M57 307 L53 325 M133 320 Q147 369 142 403 M166 306 C161 351 172 354 155 401 M133 421 Q149 426 165 422 M139 414 L144 423 M154 427 L163 436 M137 443 Q152 460 140 492 M152 443 Q137 465 136 490 M136 491 L134 543 M124 576 Q130 573 140 576' : 'M138 106 Q126 112 121 127 M135 150 Q131 171 116 184 M110 157 Q107 182 100 191 M89 202 Q98 200 109 208 M101 214 Q87 235 78 261 M81 222 Q72 250 61 269 M57 285 L67 289 M40 309 Q49 305 51 317 M39 316 Q47 316 55 324 M139 300 Q145 323 165 354 Q178 380 156 400 M145 398 C144 377 131 359 135 334 M153 311 C177 352 187 346 170 381 M137 417 Q131 425 140 435 Q147 440 154 434 Q161 429 158 420 M154 444 Q148 445 142 442 M135 455 Q128 478 131 525 M149 456 Q149 484 140 513 M126 547 Q132 554 141 556 M121 566 L110 578 M129 568 L120 583 M126 592 Q126 588 129 585 M116 590 L119 584 M108 588 L111 583 M101 586 L104 582'" />
      </g>
      <path v-bind="part('@head', 'head')" :d="back ? 'M200 6 C180 6 170 19 173 42 Q166 37 171 51 Q174 60 180 60 L182 66 Q200 78 218 66 L220 60 Q226 60 229 51 Q234 37 227 42 C230 19 220 6 200 6Z' : 'M200 6 C180 6 170 19 173 42 Q166 37 171 51 Q175 62 178 59 L180 65 Q181 69 194 79 Q200 82 206 79 Q219 69 220 65 L222 59 Q225 62 229 51 Q234 37 227 42 C230 19 220 6 200 6Z'" />
      <path class="shade" :d="back ? 'M169 105 Q185 110 196 140 L198 230 Q192 175 187 148 Q179 120 169 105 M231 105 Q215 110 204 140 L202 230 Q208 175 213 148 Q221 120 231 105 M173 41 C165 -3 232 -3 227 41 Q220 61 213 64 L202 67 Q185 66 173 41' : 'M182 68 L200 80 L218 68 Q200 99 182 68 M175 37 Q174 10 200 8 Q226 10 225 37 Q218 15 200 19 Q182 15 175 37 M148 146 Q166 166 195 154 Q173 173 151 163Z M252 146 Q234 166 205 154 Q227 173 249 163Z M155 176 L174 188 L160 186 M245 176 L226 188 L240 186 M162 218 Q162 235 190 233 Q163 231 162 218 M238 218 Q238 235 210 233 Q237 231 238 218'" />
      <path class="light" :d="back ? 'M151 111 Q171 103 190 135 Q168 117 151 111 M249 111 Q229 103 210 135 Q232 117 249 111' : 'M158 121 Q171 112 194 124 Q169 122 152 142Z M242 121 Q229 112 206 124 Q231 122 248 142Z M180 34 Q189 12 214 29 Q194 24 180 34 M180 48 L189 51 L184 55Z M220 48 L211 51 L216 55Z'" />
      <path class="detail" :d="back ? 'M200 79 L200 234 M181 84 Q187 106 194 116 M219 84 Q213 106 206 116 M156 125 C165 123 180 131 184 144 L180 169 Q170 161 162 138 M244 125 C235 123 220 131 216 144 L220 169 Q230 161 238 138 M167 186 L186 219 M233 186 L214 219 M173 229 L189 253 M227 229 L211 253 M200 266 L200 304 M146 264 Q166 241 193 266 M254 264 Q234 241 207 266 M174 44 Q181 61 184 61 M226 44 Q219 61 216 61' : 'M182 80 Q188 93 196 103 M218 80 Q212 93 204 103 M152 113 Q161 109 193 118 M248 113 Q239 109 207 118 M150 131 Q156 160 173 159 L192 156 M250 131 Q244 160 227 159 L208 156 M200 120 L200 148 M155 167 L173 181 M245 167 L227 181 M169 180 Q171 206 165 228 M231 180 Q229 206 235 228 M199 208 Q199 212 201 209 M161 239 Q176 247 187 274 M239 239 Q224 247 213 274 M176 42 Q177 14 199 18 Q222 14 224 42 M180 40 Q185 36 194 41 M220 40 Q215 36 206 41 M183 45 Q189 43 193 46 M217 45 Q211 43 207 46 M198 45 L196 55 Q199 58 203 56 M192 64 Q200 62 208 64 M197 67 L203 67'" />
    </g>
    <g v-else :transform="detailSide === 'left' ? mirror : undefined">
      <g v-if="detail.endsWith('_hand')">
        <g v-bind="part(detailSide + '_wrist')">
          <path class="main" d="M92 463Q154 475 233 462C240 483 235 500 240 524L247 564Q162 581 84 564L90 513Q94 481 92 463Z" />
          <path class="shade" d="M95 466Q163 483 231 465L232 478Q176 498 95 478ZM175 495Q174 545 184 562L172 563Q167 523 175 495Z" />
          <path class="light" d="M162 498Q164 530 161 564L147 563Q158 536 162 498Z" />
          <path class="fold" d="M101 480Q159 492 221 477M110 490Q145 496 172 491M118 507Q114 535 112 554M180 505L188 555M152 508Q150 538 144 563M208 493Q217 513 212 540" />
        </g>
        <g v-bind="part(detailSide + '_hand')">
          <path class="main" d="M55 288Q75 291 97 276Q102 272 105 258Q125 265 151 252L153 246Q177 256 203 246Q228 258 254 251C253 274 246 301 254 309Q264 322 291 298Q315 301 326 330C301 355 299 381 275 413Q260 433 233 462C196 471 133 474 92 463C87 438 56 420 54 378C52 347 59 323 55 288Z" />
          <path class="shade" d="M66 325Q68 368 106 399Q145 429 136 442C65 415 57 365 66 325M84 310Q131 280 199 310C161 298 123 304 84 310M198 322C172 356 164 405 207 449C164 428 146 356 198 322M236 370Q246 338 273 313Q254 345 236 370M208 264Q215 284 207 298Q230 278 248 278L250 257Z" />
          <path class="light" d="M244 350C225 395 230 437 204 430C175 415 186 357 218 331Q239 316 244 350M71 339Q104 367 125 387Q135 408 103 389Q81 371 71 339" />
          <path class="fold" d="M66 312Q123 275 199 310M84 309Q119 293 158 302M109 344Q144 336 179 312C194 301 213 297 236 297M234 306C202 310 179 332 169 362C161 387 169 417 189 445M182 354Q165 390 192 425M249 318Q236 331 230 349M69 325Q82 355 103 371M94 416Q120 445 145 447M125 423Q148 437 159 435M89 285Q98 282 101 286M128 274Q148 264 163 273M169 262Q180 259 192 264M213 264Q227 269 238 264" />
        </g>
        <g
          v-for="(transform, name) in fingers"
          :key="name"
          v-bind="part(detailSide + '_' + name)"
          :transform="transform"
        >
          <path class="main" d="M-25 0C-27-19-21-50-24-75C-26-94-20-115-21-135C-22-145-21-154-20-165C-18-187-12-199 0-200C13-201 19-185 20-169C21-159 23-142 22-132C21-117 25-103 24-86C22-55 27-31 25 0Q2 9-25 0Z" />
          <path class="shade" d="M-23-2Q-3-7 22-4L24 0Q-7 8-23-2M-22-86Q-12-98-17-122L-20-112ZM-15-149Q-20-170-8-189Q-14-171-10-162Z" />
          <path class="light" d="M-7-154Q-11-195 3-194Q14-185 9-152Q2-148-7-154M-12-100Q-15-128-3-124Q7-124 9-96Z" />
          <path class="fold" d="M-14-135Q0-139 15-134M-10-129Q0-132 9-129M-17-85Q1-89 17-83M-12-79Q-2-81 10-76M-14-69Q-1-73 16-70M-18-12Q-7-17 6-14M-7-7Q6-12 15-9" />
        </g>
        <g v-bind="part(detailSide + '_thumb')">
          <path class="main" d="M291 298C302 287 308 277 314 262C323 239 340 223 356 226C374 229 372 242 369 256C365 273 358 287 351 298C342 312 333 323 326 330Q315 308 291 298Z" />
          <path class="shade" d="M293 298Q306 290 320 292Q305 295 326 328Q310 306 293 298Z" />
          <path class="light" d="M320 259Q338 222 355 234Q367 243 346 269Q328 272 320 259" />
          <path class="fold" d="M316 271Q332 276 344 291M323 268Q339 273 346 282M303 297Q316 303 323 313" />
        </g>
      </g>
      <g v-else>
        <g v-bind="part(detailSide + '_ankle')">
          <path class="main" d="M126 38Q200 19 268 38C261 80 262 102 274 127C281 139 280 154 276 169Q192 153 109 184C97 173 95 160 102 145Q123 122 126 38Z" />
          <path class="shade" d="M132 57Q129 132 105 145Q143 130 132 57M120 169C160 149 167 157 213 151C175 159 144 166 120 169M215 50Q211 105 239 139Q218 99 228 47Z" />
          <path class="light" d="M144 51Q145 117 169 122Q151 114 144 51M119 146Q104 146 105 161Q111 180 119 146M242 136Q263 118 266 155Q244 165 242 136" />
          <path class="fold" d="M116 143Q106 155 112 169M125 154Q142 130 178 134M137 159Q163 146 185 146M150 94Q160 112 171 120M209 56Q203 110 226 140M253 87Q248 121 265 132M262 139Q273 144 270 157" />
        </g>
        <g v-bind="part(detailSide + '_foot')">
          <path class="main" d="M109 184Q187 153 276 169C284 214 293 247 313 285C333 324 349 363 351 389C354 404 344 425 348 445Q303 454 260 444L247 452Q215 453 185 443L176 441Q152 438 125 420L121 417Q92 417 72 395L68 390Q56 401 34 380C25 359 39 329 51 303C74 254 94 224 109 184Z" />
          <path class="shade" d="M64 287Q111 226 128 208Q82 274 77 316ZM140 208Q141 272 90 365Q128 280 140 208M168 200Q163 302 192 370Q154 296 168 200M206 187C194 250 223 296 262 356Q228 320 204 269Q191 215 206 187M273 176Q259 226 328 338Q275 234 273 176M48 360Q87 398 105 342Q95 374 129 388Q144 405 173 366Q187 430 255 386Q223 450 192 425Q164 432 132 403Q104 408 75 382Q53 397 48 360" />
          <path class="light" d="M228 190C240 260 263 290 305 338Q259 281 248 192ZM179 211Q217 291 221 365Q197 288 179 211M89 320Q141 303 130 359Q122 300 89 320M304 336Q341 333 334 370C322 381 272 384 277 362Q285 341 304 336" />
          <path class="fold" d="M117 199Q168 170 219 181M131 205Q151 194 173 195M111 240Q94 271 73 292M75 305Q63 322 67 344M136 214Q133 262 92 358M148 218Q152 275 139 337M174 208Q189 288 211 373M218 203C221 258 247 302 290 359M279 261Q294 302 311 332M288 387Q304 392 317 380M274 400Q296 418 321 403M199 394Q216 399 229 393M136 387Q149 391 163 387M94 372Q103 377 114 374" />
        </g>
        <g
          v-for="(transform, index) in toes"
          :key="index"
          v-bind="part(detailSide + (index === 4 ? '_great_toe' : '_lesser_toe'))"
          :transform="transform"
        >
          <path class="main" d="M-30 0C-28 9-30 22-26 34C-23 45-30 58-26 77C-23 91-15 99 1 100C19 101 28 87 27 73C26 54 22 50 26 34C29 22 27 14 30 0Q1-11-30 0Z" />
          <path class="shade" d="M-28 1Q-19 17-17 24Q2 12 17 15Q26 14 28 1Q1-7-28 1Z" />
          <path class="light" d="M-7 13Q0 8 8 13Q9-1 2 0Q-5-1-7 13Z" />
          <path class="fold" d="M-15 23Q1 17 15 23M-11 28Q3 24 11 28M-13 43Q-2 47 12 43" />
          <path class="nail" d="M-17 60Q0 49 17 60Q21 72 17 85Q0 91-17 85Q-20 73-17 60Z" />
        </g>
      </g>
    </g>
  </svg>
</template>

<style scoped>
[data-part] { cursor: pointer; }
.body [data-part], .main {
  stroke: #8eacbf;
  stroke-width: 0.95;
  stroke-linejoin: round;
}
.main { stroke-width: 1.45; stroke: #7897ab; }
.body .hovered, .hovered .main { stroke: #138880; stroke-width: 1.7; }
.body .selected, .selected .main { stroke: #007269; stroke-width: 2; }
.detail, .light, .shade, .fold, .nail { pointer-events: none; }
.detail, .fold {
  fill: none;
  stroke: #61869f;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.55;
}
.fold { stroke-width: 1.34; opacity: 0.7; }
.light { fill: white; opacity: 0.35; }
.shade { fill: #749cb6; opacity: 0.21; }
.nail { fill: white; fill-opacity: 0.45; stroke: #7394a8; }
.selected .fold, .selected .nail { stroke: #d4fff9; }
.selected .nail { fill-opacity: 0.19; }
</style>
