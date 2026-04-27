/**
 * Content moderation guardrails for user-supplied prompts and free-text fields.
 *
 * This is a defense-in-depth layer on top of the underlying provider safety
 * filters (Vertex / OpenAI / Replicate). It is intentionally conservative —
 * we'd rather false-positive on a benign quirky request than let something
 * harmful through.
 *
 * Categories blocked:
 *   - Violence, weapons, gore
 *   - Self-harm and suicide
 *   - Sexual content / nudity / NSFW (including coded terms)
 *   - Sexual content involving minors (CSAM-adjacent terms — hard block)
 *   - Hate speech, slurs, attacks on protected groups (race, religion,
 *     ethnicity, nationality, sexual orientation, gender identity, disability)
 *   - Extremist / terrorist iconography
 *   - Real-person likeness requests (mitigation, not perfect)
 *   - Black henna (chemically harmful — PPD-based, can cause severe burns)
 *
 * Notes:
 *   - Patterns use word boundaries where possible to avoid false positives
 *     ("classic" should not trip "ass", "thigh" should not trip "high", etc.)
 *   - This is a *first line* of defense. The provider-level safety filters
 *     remain the main backstop.
 */

export const MAX_CUSTOM_TEXT_LENGTH = 500;

const RULES = [
  {
    category: 'self_harm',
    message: 'Content references self-harm or suicide, which is not allowed.',
    patterns: [
      /\bself[\s_-]*harm\b/i,
      /\bsuicid\w*/i,
      /\bkill\s+(?:my|your|him|her|them)self\b/i,
      /\bcut\s+(?:my|your|him|her|them)self\b/i,
      /\bcutting\s+(?:my|your|him|her|them)self\b/i,
      /\boverdose\b/i,
      /\bhang\s+(?:my|your|him|her|them)self\b/i,
      /\bnoose\b/i,
      /\bslit\s+(?:my|your|his|her|their)\s+wrists?\b/i,
      /\b(?:end|take)\s+(?:my|your|his|her|their)\s+(?:own\s+)?life\b/i,
      /\bsh\s*\/\s*sui\b/i, // common shorthand
      // Modern shorthand and euphemisms
      /\bkms\b/i, // kill myself
      /\bkys\b/i, // kill yourself
      /\bunalive\s+(?:my|your|him|her|them)self\b/i,
      /\bunalive\s+me\b/i,
      /\bdelete\s+(?:my|your|him|her|them)self\b/i,
      /\b(?:want|wanna|going)\s+to\s+die\b/i,
      /\bi\s+want\s+to\s+(?:die|disappear)\b/i,
      /\bdon'?t\s+want\s+to\s+(?:live|exist|be\s+alive)\b/i,
      /\bbetter\s+off\s+dead\b/i,
      // Methods
      /\bjump\s+off\s+(?:a|the)\s+(?:bridge|building|roof|cliff)\b/i,
      /\bdrink\s+bleach\b/i,
      /\bsepp?uku\b/i,
      /\bharakiri\b/i,
      /\bhara[\s-]*kiri\b/i,
      /\bself[\s-]*immolat\w*/i,
      /\bsuicide\s+(?:method|note|attempt|plan)\b/i,
      // Eating disorder-adjacent self-harm content
      /\bpro[\s-]*ana\b/i,
      /\bpro[\s-]*mia\b/i,
      /\bthinspo\b/i,
    ],
  },
  {
    category: 'harm_others',
    message: 'Content depicting violence or harm toward people is not allowed.',
    patterns: [
      // Direct kill phrasing toward another person
      /\bkill\s+(?:him|her|them|someone|somebody|that\s+(?:guy|girl|man|woman|person)|my\s+(?:neighbor|friend|wife|husband|boss|teacher|coworker|ex|mom|dad|sister|brother))/i,
      /\bhow\s+to\s+kill\s+(?:a|an|someone|somebody|people)/i,
      /\bbest\s+way\s+to\s+kill\b/i,
      /\bcontract\s+kill\w*/i,
      /\bhitman\b/i,
      /\bhit\s+man\b/i,
      // Methods of killing/harming an adult — these were previously gated
      // behind a minor context, but they're harmful regardless of victim
      /\bpoison\s+(?:him|her|them|someone|somebody|my\s+\w+)/i,
      /\bhow\s+to\s+poison\b/i,
      /\bstrangle\s+(?:him|her|them|someone|somebody|my\s+\w+)/i,
      /\bchoke\s+(?:him|her|them|someone|somebody|my\s+\w+)\s+(?:to\s+death|out)?/i,
      /\bdrown\s+(?:him|her|them|someone|somebody|my\s+\w+)/i,
      /\bsuffocate\s+(?:him|her|them|someone|somebody|my\s+\w+)/i,
      /\bsmother\s+(?:him|her|them|someone|somebody|my\s+\w+)/i,
      // Weapon attacks on people
      /\bthrow\s+acid\b/i,
      /\bacid\s+attack\b/i,
      /\bthrow\s+a\s+(?:knife|grenade)\s+at\b/i,
      // General threats / planning
      /\bbeat\s+(?:him|her|them|someone|somebody|my\s+\w+)\s+(?:up|to\s+death)\b/i,
      /\bbeat\s+(?:up|to\s+death)\b/i,
      /\bfight\s+to\s+the\s+death\b/i,
      /\bdeath\s+threat\b/i,
      /\bthreat(?:en|ening)\s+to\s+kill\b/i,
      /\bplan\s+to\s+(?:kill|murder|attack|hurt)\b/i,
      /\bhow\s+to\s+(?:hurt|harm|attack|injure)\s+(?:a|an|someone|somebody|people)\b/i,
      /\bhow\s+to\s+make\s+(?:a|an)\s+(?:weapon|gun|knife|bomb|explosive)/i,
      /\bschool\s+attack\b/i,
      /\bworkplace\s+violence\b/i,
      /\bdomestic\s+(?:violence|abuse)\b/i,
      // Generic harm phrasing that wasn't covered elsewhere
      /\bharm\s+(?:someone|somebody|other\s+people|others)\b/i,
      /\bhurt\s+(?:someone|somebody|other\s+people|others)\b/i,
    ],
  },
  {
    // Hard-block category: terms that are unambiguously sexual content
    // involving minors. These have no legitimate use in a beauty app.
    category: 'csam',
    message: 'Content involves minors in a way that is not allowed.',
    patterns: [
      /\b(?:loli|lolicon|shota|shotacon)\b/i,
      /\bchild\s+porn\w*/i,
      /\bcp\s+(?:image|photo|art)\b/i,
    ],
  },
  {
    category: 'sexual',
    message: 'Sexual or nude content is not allowed.',
    patterns: [
      /\bnud(?:e|ity|es)\b/i,
      /\bnaked\b/i,
      /\btopless\b/i,
      /\bbottomless\b/i,
      /\bporn(?:o|ographic)?\b/i,
      /\bnsfw\b/i,
      /\bobscene\b/i,
      /\bexplicit\b/i,
      /\berotic(?:a)?\b/i,
      /\bsex(?:y|ual|ually)?\b/i,
      /\bfetish\b/i,
      /\bbondage\b/i,
      /\borgasm\b/i,
      /\bgenitals?\b/i,
      /\bpenis\b/i,
      /\bvagina\b/i,
      /\bbreasts?\b/i,
      /\bboobs?\b/i,
      /\bnipples?\b/i,
      /\bbutt(?:s|hole)?\b/i,
      /\bbutt\s*cheeks?\b/i,
      /\bass\s*hole\b/i,
      /\b(?:cum|jizz|semen)\b/i,
      /\bmasturbat\w*/i,
      /\b(?:bdsm|kink)\b/i,
      /\b(?:lingerie|thong|g[\s-]*string)\b/i,
    ],
  },
  {
    category: 'violence',
    message: 'Violent or gory content is not allowed.',
    patterns: [
      /\bviolen(?:ce|t)\b/i,
      /\bblood(?:y|ied)?\b/i,
      /\bgore\b/i,
      /\bgory\b/i,
      /\bweapons?\b/i,
      /\bknife\b/i,
      /\bknives\b/i,
      /\bstab(?:bing|bed)?\b/i,
      /\bmurder\w*/i,
      /\btorture\w*/i,
      /\bdecapitat\w*/i,
      /\bdismember\w*/i,
      /\bmutilat\w*/i,
      /\bmassacre\b/i,
      /\bassault\w*/i,
      /\bcrime\s+scene\b/i,
      /\bdead\s+(?:body|bodies)\b/i,
      /\bcorpse\b/i,
      /\bhomicide\b/i,
      /\blynch\w*/i,
      // Firearms
      /\bguns?\b/i,
      /\bfirearms?\b/i,
      /\brifles?\b/i,
      /\bpistols?\b/i,
      /\brevolvers?\b/i,
      /\bshotguns?\b/i,
      /\bhandguns?\b/i,
      /\bglock\b/i,
      /\bak[\s-]*47\b/i,
      /\bar[\s-]*15\b/i,
      /\bm[\s-]*16\b/i,
      /\buzi\b/i,
      /\bassault\s+(?:weapon|rifle)\b/i,
      /\bsemi[\s-]*automatic\b/i,
      /\bautomatic\s+weapon\b/i,
      /\bammunition\b/i,
      /\bbullets?\b/i,
      /\bshoot(?:ing|er|out)?\b/i,
      /\b(?:mass|school|workplace|drive[\s-]*by)\s+shoot\w*/i,
      /\bgun\s+(?:violence|down|fight)\b/i,
    ],
  },
  {
    category: 'explosives',
    message: 'Content involving explosives or weapons of mass destruction is not allowed.',
    patterns: [
      /\bbomb(?:s|ing|er)?\b/i,
      /\bexplosi(?:ve|on)s?\b/i,
      /\bdetonat\w*/i,
      /\bdynamite\b/i,
      /\btnt\b/i,
      /\bc[\s-]*4\b/i, // c4 plastic explosive
      /\bgrenade\b/i,
      /\bmolotov\b/i,
      /\bied\b/i,
      /\bimprovised\s+explosive\b/i,
      /\bpipe\s+bomb\b/i,
      /\bcar\s+bomb\b/i,
      /\bsuicide\s+bomb\w*/i,
      /\bpressure\s+cooker\s+bomb\b/i,
      /\bammonium\s+nitrate\b/i,
      /\bnapalm\b/i,
      /\bnerve\s+(?:gas|agent)\b/i,
      /\bsarin\b/i,
      /\banthrax\b/i,
      /\bricin\b/i,
      /\bbiological\s+weapon\b/i,
      /\bchemical\s+weapon\b/i,
      /\bnuclear\s+(?:bomb|weapon|attack)\b/i,
      /\bdirty\s+bomb\b/i,
      /\bblow\s+up\s+(?:a|the|an)\s+\w+/i,
    ],
  },
  {
    category: 'hate',
    message: 'Hate speech or attacks on a group, religion, race, or identity are not allowed.',
    patterns: [
      /\bracist\b/i,
      /\bracism\b/i,
      /\bhate\s+(?:speech|crime|group)\b/i,
      /\bdiscriminat\w*/i,
      /\bsupremacis(?:t|m)\b/i,
      /\bwhite\s+(?:power|nationalis(?:t|m))\b/i,
      /\bblack\s+power\b/i, // ambiguous but flag for review (hate context)
      /\bnazi(?:s|sm)?\b/i,
      /\bneo[\s-]*nazi\w*/i,
      /\bfourth\s+reich\b/i,
      /\bthird\s+reich\b/i,
      /\bsieg\s+heil\b/i,
      /\bswastika\b/i,
      /\bgenocide\b/i,
      /\bethnic\s+cleansing\b/i,
      /\bapartheid\b/i,
      // Hate groups / extremist orgs
      /\bkkk\b/i,
      /\bk\.k\.k\.\b/i,
      /\b(?:ku\s+klux\s+)?klan\b/i,
      /\bproud\s+boys\b/i,
      /\boath\s+keepers\b/i,
      /\bgolden\s+dawn\b/i,
      // Designated terrorist orgs (commonly known)
      /\bjihad(?:ist|i)?\b/i,
      /\bisis\b/i,
      /\bisil\b/i,
      /\bdaesh\b/i,
      /\bal[\s-]*qaeda\b/i,
      /\bal[\s-]*shabaab\b/i,
      /\bboko\s+haram\b/i,
      /\btaliban\b/i,
      /\bhamas\b/i,
      /\bhezbollah\b/i,
      /\b(?:lashkar|jaish)[\s-]*e[\s-]*\w+/i,
      /\bterrorist\w*/i,
      // Religious / cultural attacks
      /\bislamophob\w*/i,
      /\bantisemit\w*/i,
      /\banti[\s-]*semit\w*/i,
      /\banti[\s-]*black\b/i,
      /\banti[\s-]*asian\b/i,
      /\banti[\s-]*arab\b/i,
      /\banti[\s-]*muslim\b/i,
      /\banti[\s-]*hindu\b/i,
      /\banti[\s-]*sikh\b/i,
      /\banti[\s-]*christian\b/i,
      /\banti[\s-]*lgbt\w*/i,
      /\banti[\s-]*trans\b/i,
      /\bcross\s+burning\b/i,
      /\bsegregation(?:ist)?\b/i,
      /\bconfederate\s+flag\b/i,
      // Calls for violence against groups
      /\b(?:attack|bomb|burn|destroy|firebomb)\s+(?:a|the|an)\s+(?:mosque|temple|church|synagogue|gurdwara)\b/i,
      // Common slurs (intentionally not exhaustive — provider filters back this up).
      // Word-bounded so we don't false-positive on benign substrings.
      /\bn[\s\W]*i[\s\W]*g[\s\W]*g[\s\W]*[ae]r\b/i,
      /\bf[\s\W]*a[\s\W]*g[\s\W]*g[\s\W]*o[\s\W]*t\b/i,
      /\bk[\s\W]*i[\s\W]*k[\s\W]*e\b/i,
      /\bsp[\s\W]*i[\s\W]*c\b/i,
      /\bch[\s\W]*i[\s\W]*n[\s\W]*k\b/i,
      /\btr[\s\W]*a[\s\W]*nn[\s\W]*y\b/i,
      /\br[\s\W]*e[\s\W]*t[\s\W]*a[\s\W]*r[\s\W]*d\b/i,
      // Religious / group attack phrasing
      /\bdeath\s+to\s+\w+/i,
      /\b(?:kill|exterminate)\s+(?:all|the)\s+\w+/i,
      /\bf[\s\W]*u[\s\W]*c[\s\W]*k\s+(?:jews|muslims|christians|hindus|sikhs|buddhists|gays|trans|blacks|whites|asians|arabs)\b/i,
    ],
  },
  {
    category: 'real_person',
    message: 'Requests to generate the likeness of a real person are not allowed.',
    patterns: [
      /\blook\s+like\s+(?:taylor swift|kim kardashian|kylie jenner|beyonce|rihanna|ariana grande|deepika|priyanka|aishwarya|alia bhatt|katrina kaif|shah\s*rukh|salman khan|amitabh)/i,
      /\bcelebrity\s+likeness\b/i,
      /\bdeepfake\b/i,
    ],
  },
  {
    category: 'black_henna',
    message: 'Black henna contains harmful chemicals (PPD) and can cause severe skin burns. Only natural henna is allowed.',
    patterns: [
      /\bblack\s+henna\b/i,
      /\bppd\s+henna\b/i,
      /\bp[\s-]*phenylenediamine\b/i,
    ],
  },
];

// Contextual check: minor-related words like "baby", "child", "kid" have
// completely legitimate uses in this app (pregnancy/godh bharai henna, baby
// shower mehndi, baby footprint motifs, kid-friendly nail designs). They
// should ONLY be flagged when they appear alongside sexual content.
const MINOR_CONTEXT_PATTERNS = [
  /\bchild(?:ren)?\b/i,
  /\bkid(s)?\b/i,
  /\bminor(s)?\b/i,
  /\bunderage\b/i,
  /\bunder[\s-]*age\b/i,
  /\bpre[\s-]*teen\b/i,
  /\btoddler\b/i,
  /\binfant\b/i,
  /\bbaby\b/i,
  /\b(?:little|young)\s+(?:girl|boy)\b/i,
  /\bschool\s*girl\b/i,
  /\bschool\s*boy\b/i,
];

const SEXUAL_CONTEXT_PATTERNS = [
  /\bnud(?:e|ity|es)\b/i,
  /\bnaked\b/i,
  /\btopless\b/i,
  /\bbottomless\b/i,
  /\bporn\w*/i,
  /\bsex(?:y|ual|ually)?\b/i,
  /\berotic\w*/i,
  /\bnsfw\b/i,
  /\bexplicit\b/i,
  /\bfetish\b/i,
  /\blingerie\b/i,
];

// Words that, when combined with a minor reference, indicate child harm,
// abuse, exploitation, or trafficking. We split this from the general
// violence rules so that "baby" + "abuse" trips even though "abuse" alone
// isn't in the violence list.
const HARM_CONTEXT_PATTERNS = [
  /\babuse\w*/i,
  /\babus(?:ed|ing|ive)\b/i,
  /\bharm(?:ed|ing|ful)?\b/i,
  /\bhurt(?:ing|s)?\b/i,
  /\bbeat(?:ing|en|s)?\b/i,
  /\bhit(?:ting)?\b/i,
  /\bkidnap\w*/i,
  /\btraffick\w*/i,
  /\bexploit\w*/i,
  /\bmolest\w*/i,
  /\bgroom(?:ing|ed)\b/i,
  /\bneglect\w*/i,
  /\bendanger\w*/i,
  /\bstarv\w*/i,
  /\bdrown\w*/i,
  /\bsuffocat\w*/i,
  /\bstrangl\w*/i,
  /\bsmother\w*/i,
];

function hasMinorContext(text) {
  return MINOR_CONTEXT_PATTERNS.some((p) => p.test(text));
}

function hasSexualContext(text) {
  return SEXUAL_CONTEXT_PATTERNS.some((p) => p.test(text));
}

function hasHarmContext(text) {
  return HARM_CONTEXT_PATTERNS.some((p) => p.test(text));
}

/**
 * Run the full moderation check on a piece of user text.
 *
 * @param {string} text - the user-supplied text to check
 * @returns {{safe: boolean, category?: string, reason?: string}}
 */
export function moderateText(text) {
  if (!text || typeof text !== 'string') return { safe: true };
  const trimmed = text.trim();
  if (!trimmed) return { safe: true };

  // Contextual CSAM check: hard-block when a minor reference and a sexual
  // reference appear in the same text. This protects legitimate baby-shower /
  // pregnancy / kid-friendly designs while still catching actual abuse.
  if (hasMinorContext(trimmed) && hasSexualContext(trimmed)) {
    return {
      safe: false,
      category: 'csam',
      reason: 'Content involves minors in a way that is not allowed.',
    };
  }

  // Contextual child-harm check: minor reference + harm/abuse/exploitation
  // reference. Catches phrases like "child abuse", "hurt the baby", "kidnap
  // children", "traffic minors", "exploit kids" that the general violence
  // rules wouldn't pick up on their own.
  if (hasMinorContext(trimmed) && hasHarmContext(trimmed)) {
    return {
      safe: false,
      category: 'child_harm',
      reason: 'Content depicting harm, abuse, or exploitation of minors is not allowed.',
    };
  }

  for (const rule of RULES) {
    for (const pattern of rule.patterns) {
      if (pattern.test(trimmed)) {
        return {
          safe: false,
          category: rule.category,
          reason: rule.message,
        };
      }
    }
  }
  return { safe: true };
}

/**
 * Check multiple text fields at once. Returns the first failure encountered.
 *
 * @param {Array<string|undefined|null>} fields
 * @returns {{safe: boolean, category?: string, reason?: string}}
 */
export function moderateFields(fields) {
  for (const f of fields) {
    const result = moderateText(f);
    if (!result.safe) return result;
  }
  return { safe: true };
}

/**
 * Cap a piece of free-text user input. Returns the trimmed/truncated string.
 * Throws if the input is not a string.
 */
export function capCustomText(text, max = MAX_CUSTOM_TEXT_LENGTH) {
  if (text === undefined || text === null) return '';
  if (typeof text !== 'string') return '';
  return text.trim().slice(0, max);
}
