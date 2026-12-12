// ── Goofy Licenses: Multi-Line Blueprint Registry (CLIENT) ──────────────────
// SINGLE SOURCE OF TRUTH for the repeatable Goofy License formula.
// Every license line (G.O.A.T., Clown, Forklift, and future AI-generated
// custom licenses) is defined by one spec object here:
//   - card geometry & templates (1010×638 CR80)
//   - builder theme, copy, FAQ, intro sting, QR proclamation crawl & modal
//   - success page copy
//   - 2-up US Letter printable booklet copy (public/goofy/booklet.html)
//   - 6×4 thermal-safe certificate & envelope copy (certificate.html + Command Station)
//
// Adding a curated line: add its spec here (plus its seal in seal.js, line
// entry in /lines.js + functions/_shared/lines.js, and stamped card images).
// Future AI-generated lines can pass an identical runtime spec object directly
// into GoofyCard.render(), booklet.html, and certificate.html.
(function (root) {
  'use strict';

  var SPECS = {
    goat: {
      id: 'goat',
      slug: '/goat',
      name: 'G.O.A.T. License',
      shortName: 'G.O.A.T.',
      title: 'Goofy Licenses: Nominate a GOAT',
      description: 'Nominate someone for an official G.O.A.T. license. Watch it render live, then file it with the Council.',
      emoji: '🐐',
      authority: 'Council of G.O.A.T. Affairs',
      authorityFull: 'The Council of G.O.A.T. Affairs',
      authorityShort: 'THE COUNCIL',
      authorityUpper: 'THE COUNCIL OF G.O.A.T. AFFAIRS',
      licenceNo: 'GOAT-0001',
      signatory: 'Gerald',
      signatoryTitle: 'Keeper of the Seal',
      theme: {
        bg: '#f4efe3',
        bg2: '#fffdf7',
        card: '#ffffff',
        gold: '#a86e0a',
        gold2: '#8a5f06',
        cream: '#2b2118',
        muted: '#7c7264',
        line: 'rgba(120,90,20,.28)',
        ctaBg: '#f5c542',
        ctaText: '#2a1a05',
        ctaShadow: '#c8920f',
        eyebrowBg: '#f5c542',
        eyebrowText: '#2a1a05',
        scene: 'mountains'
      },
      card: {
        TW: 1010,
        TH: 638,
        PHOTO_BOX: { x: 30, y: 89, w: 324, h: 410, r: 12 },
        QR_BOX: { x: 851, y: 33, w: 128, h: 128, pad: 0, r: 0 },
        FIELDS: {
          recipient: { x: 35, w: 321, base: 557, max: 52, font: '"Pinyon Script",cursive', color: '#202030', align: 'center', source: 'recipient' },
          giver:     { x: 383, w: 234, base: 557, max: 52, font: '"Pinyon Script",cursive', color: '#202030', align: 'center', source: 'giver', variantOnly: 'custom-giver' }
        },
        TPL: {
          'standard':     '/goofy/images/product-standard.png',
          'custom-giver': '/goofy/images/bg-custom-giver.png',
          'custom-anon':  '/goofy/images/bg-custom-anon.png'
        },
        carousel: [
          { src: '/goofy/images/product-standard.png', alt: 'Standard G.O.A.T. license kit' },
          { src: '/goofy/images/product-custom-giver.png', alt: 'Custom G.O.A.T. license with giver credit' },
          { src: '/goofy/images/product-custom-anon.png', alt: 'Custom anonymous G.O.A.T. license example' },
          { src: '/goofy/images/product-template-giver.png', alt: 'Custom G.O.A.T. license template, your image here' },
          { src: '/goofy/images/product-template-anon.png', alt: 'Anonymous G.O.A.T. license template, your image here' }
        ],
        optionThumbs: {
          standard: '/goofy/images/product-standard.png',
          custom:   '/goofy/images/product-custom-giver.png'
        },
        variantLabels: {
          'standard':     'G.O.A.T. Licence, Standard nomination',
          'custom-giver': 'G.O.A.T. Licence, Custom nomination (with giver credit)',
          'custom-anon':  'G.O.A.T. Licence, Custom nomination (anonymous)'
        },
        captions: {
          'standard':     '★ Live preview: the Standard kit, certified & generic.',
          'custom-giver': '★ Live preview: their photo, their name, presented by you.',
          'custom-anon':  '★ Live preview: their photo, their name, presented by no one.'
        },
        standardDesc: 'Generic certified kit. No photo, no names, pure bureaucracy.',
        customDesc: 'Their photo & name on the licence. Presented by you, or stay anonymous.'
      },
      ui: {
        brandSub: 'THE COUNCIL OF G.O.A.T. AFFAIRS',
        introLine: 'THE COUNCIL',
        introMain: 'NOW IN SESSION',
        introStamp: '★ CERTIFIED ★',
        eyebrow: '★ THE COUNCIL IS NOW IN SESSION ★',
        h1Html: 'Someone you know is a <span class="hl">G.O.A.T.</span> Make it official.',
        subtitleHtml: 'Pick a licence below, add your nominee, watch it render live. The <b>processing fee</b> is the only thing charged.',
        lineupCaption: '★ The lineup: pick your honor on the right.',
        giverPlaceholder: 'e.g. Dave from Accounting',
        nomPlaceholder: 'e.g. Greg',
        anonNote: 'No giver on the licence. The Council keeps your secret. Same $8.95.',
        selfNomHtml: '🥸 <b>Nominate myself</b> (mail the kit to me)',
        reviewTitle: 'File it with the Council',
        crawlKicker: 'THE COUNCIL OF G.O.A.T. AFFAIRS',
        crawlTitleHtml: 'WELCOME TO<br/>THE COUNCIL',
        crawlParagraphs: [
          'In a ceremony centuries in the making, the Council has convened under seal and starlight…',
          'Your legend has been certified. Your license is official. You are G.O.A.T.',
          'And with legend status comes duty. By rubber stamp and unanimous hoof, the RIGHT OF NOMINATION is hereby granted to you.',
          'Bestow it upon one worthy legend. Name them, and the Council itself shall deliver their certification.',
          'Should you know of someone who you would like to nominate into the council, this is now your right and it cannot be taken away. Congratulations and welcome.'
        ],
        qrModalTitle: '🐐 Right of Nomination Granted',
        qrModalBody: "You're officially a G.O.A.T. Now you get to name the next one, and the Council mails them their license.",
        qrModalCta: 'Nominate someone →',
        qrModalNote: 'From {price}, the processing fee.',
        faq: [
          ['What does the processing fee cover?', 'The fee IS the price: $4.95 Standard, $8.95 Custom, stamp-mail delivery included. Want tracking? Tracked shipping is an optional upgrade at checkout. No other fees, ever. The Council forbids drip pricing.'],
          ['What is drip pricing? (And why does the Council forbid it?)', 'Drip pricing is when a seller advertises one price, then drips extra fees on you at checkout (service fees, processing fees, facility charges). Concert tickets are the classic offender. The Council considers this dishonorable conduct. Every price on this page IS the fee.'],
          ['Who gets the kit, me or them?', "Them. You pay the fee and enter the recipient's name and mailing address. The kit is mailed to your nominee."],
          ['Can I nominate my boss?', 'The Council does not ask about workplace dynamics. The Council only asks for a mailing address.'],
          ['Is the goat on the seal a specific goat?', 'Yes. His name is Gerald. He has seniority and cannot be reached for comment.'],
          ['How long does Council processing take?', '2–3 business days of printing, plus 3–5 days of mail, plus a centuries-old tradition of moving exactly this fast.'],
          ['Can I nominate myself?', 'Absolutely. Nominating yourself is true GOAT behavior. Tick the box.']
        ]
      },
      success: {
        titlePrefix: 'Nomination',
        verifyingH1: 'FILING WITH<br/>THE COUNCIL…',
        verifyingSub: 'The clerks are stamping your nomination. One moment.',
        confirmedH1: 'NOMINATION<br/>FILED! ★',
        confirmedCopyHtml: 'The Council has accepted your nomination. The certified <b>G.O.A.T. license kit</b> will be printed, sealed, and mailed to your nominee. Watch that mailbox.',
        filingLabel: 'COUNCIL FILING NUMBER',
        step1Html: '🖨️ The Council prints the certified license <b>(2–3 business days)</b>.',
        step2Html: '📮 The kit is sealed, stamped, and mailed to <b>your nominee</b>.',
        againCta: '🐐 Nominate another GOAT →'
      },
      booklet: {
        borderColor: '#9b1c2c',
        frontTitle: 'THE\nG.O.A.T.\nCODE',
        frontSubtitle: 'Official Handbook of the High\nCouncil of GOAT Affairs',
        backIssue: 'OFFICIAL ISSUE',
        backAuthority: 'COUNCIL OF G.O.A.T.\nAFFAIRS',
        backHeading: 'YOUR RIGHT OF NOMINATION',
        backBody: "As a certified GOAT, you hold one of the Council's most sacred privileges: the right to nominate another individual for GOAT status.",
        qrCaption: 'Scan to nominate the next GOAT',
        backFooter: 'THE COUNCIL REVIEWS EVERY NOMINATION WITH\nEXTREME SERIOUSNESS.',
        letterHeading: 'A LETTER FROM THE\nCHAIRMAN',
        letterParagraphs: [
          'Being the G.O.A.T. is not a title. It is a burden.',
          'Many will congratulate you. Few will understand what this certification cost:',
          'Years of being undeniable in rooms where no one was watching.',
          'Victories in games nobody was scoring.',
          'Years of inspiring the kids.',
          'Let the record reflect: you did not apply for this honor. The Council observed, deliberated, and concluded, unanimously and not without argument, that there was no alternative.',
          'Hear now a final caution. Beware of those who claim this status but do not carry the necessary licensure. Many a soul claims to be goated, but when called to produce proof, as required herein, looks away in shame, for they possess no goat license.',
          'You are hereby licensed, certified, and firmly established as a G.O.A.T. Show your license with pride. Carry it on all occasions, and reveal it to doubters and friends alike when they question your status.'
        ],
        letterSignoff: 'So it is written. So it shall be,',
        letterSignature: 'The Chairman',
        insideRightHeading: 'YOUR G.O.A.T.\nLICENSE'
      },
      certificate: {
        header: 'THE COUNCIL OF G.O.A.T. AFFAIRS',
        sub: 'Certificate of Nomination',
        achieve: {
          'standard':     'is hereby recognized as a certified G.O.A.T. and entered into the Council record.',
          'custom-giver': 'whose likeness and name are hereby entered into the Council record as a certified G.O.A.T.',
          'custom-anon':  'whose likeness and name are hereby entered into the Council record as a certified G.O.A.T.'
        },
        signatory: 'Gerald',
        signatoryTitle: 'Keeper of the Seal',
        qrCaptionHtml: 'Scan to nominate<br/>the next legend',
        fileFallback: 'Filed by the Council',
        downloadPrefix: 'goat-cert-'
      },
      envelope: {
        sender: 'THE COUNCIL OF G.O.A.T. AFFAIRS',
        officialHtml: 'OFFICIAL<br>COUNCIL BUSINESS<small>PENALTY FOR PRIVATE USE: NONE</small>',
        orderLine: 'BY ORDER OF THE COUNCIL',
        deliverLine: 'Deliver to the Honorable',
        selfNote: 'Self-nominated. Bold move.',
        anonNote: 'Nominated by a secret admirer',
        stdNote: 'Nominated by a fellow legend',
        warningHtml: 'DO NOT BEND<br>HANDLE WITH REVERENCE'
      }
    },

    clown: {
      id: 'clown',
      slug: '/clown',
      name: 'Clown License',
      shortName: 'Clown',
      title: 'Goofy Licenses: Certify a Clown',
      description: 'Certify someone with an official Clown License. Fully licensed to honk across all 50 states, printed on a real card and mailed to their door.',
      emoji: '🤡',
      authority: 'International Order of Clowns',
      authorityFull: 'The International Order of Clowns',
      authorityShort: 'THE ORDER',
      authorityUpper: 'INTERNATIONAL ORDER OF CLOWNS',
      licenceNo: 'HONK-777-LOL',
      signatory: 'Bobo J. Giggles',
      signatoryTitle: 'Grand Ringmaster',
      theme: {
        bg: '#ecf6ff',
        bg2: '#ffffff',
        card: '#ffffff',
        gold: '#c81e45',
        gold2: '#9a1433',
        cream: '#1a2342',
        muted: '#576585',
        line: 'rgba(29,78,176,.24)',
        ctaBg: '#ffd43b',
        ctaText: '#231600',
        ctaShadow: '#c79700',
        eyebrowBg: '#ffd43b',
        eyebrowText: '#231600',
        scene: 'carnival'
      },
      card: {
        TW: 1010,
        TH: 638,
        PHOTO_BOX: { x: 55, y: 164, w: 238, h: 285, r: 14 },
        QR_BOX: { x: 862, y: 18, w: 122, h: 122, pad: 6, r: 10, border: '#d2e0f0' },
        FIELDS: {
          name: {
            x: 452, w: 295, base: 199, max: 28,
            font: '700 {size}px "Fredoka","Inter",-apple-system,sans-serif',
            color: '#141724', align: 'left', source: 'recipient'
          },
          recipient: {
            x: 545, w: 400, base: 574, max: 48,
            font: '{size}px "Pinyon Script",cursive',
            color: '#141c34', align: 'center', source: 'recipient',
            byVariant: {
              'custom-giver': { x: 488, w: 236, base: 574, max: 42 },
              'custom-anon':  { x: 545, w: 400, base: 574, max: 48 }
            }
          },
          giver: {
            x: 748, w: 236, base: 574, max: 42,
            font: '{size}px "Pinyon Script",cursive',
            color: '#141c34', align: 'center', source: 'giver',
            variantOnly: 'custom-giver'
          }
        },
        TPL: {
          'standard':     '/goofy/images/clown/product-standard.png',
          'custom-giver': '/goofy/images/clown/bg-custom-giver.png',
          'custom-anon':  '/goofy/images/clown/bg-custom-anon.png'
        },
        carousel: [
          { src: '/goofy/images/clown/product-standard.png', alt: 'Standard Certified Clown License: Bobo J. Giggles' },
          { src: '/goofy/images/clown/product-custom-giver.png', alt: 'Custom Certified Clown License with giver credit' },
          { src: '/goofy/images/clown/product-custom-anon.png', alt: 'Custom anonymous Certified Clown License example' },
          { src: '/goofy/images/clown/product-template-giver.png', alt: 'Custom Clown License template, your photo here' },
          { src: '/goofy/images/clown/product-template-anon.png', alt: 'Anonymous Clown License template, your photo here' }
        ],
        optionThumbs: {
          standard: '/goofy/images/clown/product-standard.png',
          custom:   '/goofy/images/clown/product-custom-giver.png'
        },
        variantLabels: {
          'standard':     'Clown License, Standard certification',
          'custom-giver': 'Clown License, Custom certification (with giver credit)',
          'custom-anon':  'Clown License, Custom certification (anonymous)'
        },
        captions: {
          'standard':     '★ Live preview: the Standard Bobo kit, certified & ready to honk.',
          'custom-giver': '★ Live preview: their photo, their name, presented by you.',
          'custom-anon':  '★ Live preview: their photo, their name, anonymous prank.'
        },
        standardDesc: 'Bobo J. Giggles certified kit. No photo, no names, pure circus bureaucracy.',
        customDesc: 'Their photo & name on the license. Presented by you, or stay anonymous.'
      },
      ui: {
        brandSub: 'INTERNATIONAL ORDER OF CLOWNS',
        introLine: 'INTERNATIONAL ORDER OF CLOWNS',
        introMain: 'CIRCUS IN SESSION',
        introStamp: '★ CERTIFIED SILLY ★',
        eyebrow: '★ INTERNATIONAL ORDER OF CLOWNS ★',
        h1Html: 'Someone you know is a total <span class="hl">Clown.</span> Make it official.',
        subtitleHtml: 'Pick a license below, add your nominee, watch it render live. The <b>processing fee</b> is the only thing charged.',
        lineupCaption: '★ The lineup: pick your certification on the right.',
        giverPlaceholder: 'e.g. Dave from Accounting',
        nomPlaceholder: 'e.g. Greg',
        anonNote: 'No giver on the license. The Order keeps your secret. Same $8.95.',
        selfNomHtml: '🤡 <b>Certify myself</b> (mail the kit to me)',
        reviewTitle: 'File it with the Order',
        crawlKicker: 'INTERNATIONAL ORDER OF CLOWNS',
        crawlTitleHtml: 'WELCOME TO<br/>THE CIRCUS',
        crawlParagraphs: [
          'Under the big top and by unanimous honk, the International Order of Clowns has convened…',
          'Your silliness has been verified. Your license is official. You are authorized in all 50 states.',
          'And with clownship comes duty. By red nose and tiny car, the RIGHT OF NOMINATION is hereby granted to you.',
          'Bestow it upon the next worthy goofball. Name them, and the Order itself shall mail their certification.',
          'Should you know of a coworker, roommate, or friend who clearly belongs in the circus, this right is now yours. Honk responsibly.'
        ],
        qrModalTitle: '🤡 Right of Nomination Granted',
        qrModalBody: "You're officially a Certified Clown. Now you get to nominate the next goofball, and the Order mails them their license.",
        qrModalCta: 'Nominate a clown →',
        qrModalNote: 'From {price}, the processing fee.',
        faq: [
          ['What does the processing fee cover?', 'The fee IS the price: $4.95 Standard, $8.95 Custom, stamp-mail delivery included. Want tracking? Tracked shipping is an optional upgrade at checkout. No other fees, ever. The Order forbids drip pricing.'],
          ['What comes in the Clown License kit?', 'The printed PVC Clown License card, the official folded "The Clown Code" handbook, and a 6×4 Certificate of Clownship mailed directly to your nominee.'],
          ['Who gets the kit, me or them?', "Them. You pay the fee and enter the recipient's name and mailing address. The kit is mailed straight to your nominee."],
          ['Can I send it anonymously?', 'Yes. Flip the "Presented by" toggle to "Stay anonymous." No giver name prints on the card, and the Order keeps your secret.'],
          ['Who is Bobo J. Giggles?', 'Grand Ringmaster of the International Order of Clowns, License No. HONK-777-LOL, Size 23 shoes, undefeated in pie evasion.'],
          ['How long does processing take?', '2–3 business days of printing, plus 3–5 days of mail, delivered via standard tiny-car courier (USPS).'],
          ['Can I certify myself?', 'Absolutely. Self-certifying as a clown is peak comedy. Tick the box.']
        ]
      },
      success: {
        titlePrefix: 'Clown Filing',
        verifyingH1: 'FILING WITH<br/>THE ORDER…',
        verifyingSub: 'The clerks are honking and stamping your nomination. One moment.',
        confirmedH1: 'CLOWN LICENSE<br/>FILED! ★',
        confirmedCopyHtml: 'The International Order of Clowns has accepted your nomination. The certified <b>Clown License kit</b> will be printed, sealed, and mailed to your nominee. Watch that mailbox.',
        filingLabel: 'ORDER FILING NUMBER',
        step1Html: '🖨️ The Order prints the certified clown license <b>(2–3 business days)</b>.',
        step2Html: '📮 The kit is sealed, stamped, and mailed to <b>your nominee</b>.',
        againCta: '🤡 Certify another Clown →'
      },
      booklet: {
        borderColor: '#b91c3a',
        frontTitle: 'THE\nCLOWN\nCODE',
        frontSubtitle: 'Official Handbook of the International\nOrder of Clowns',
        backIssue: 'OFFICIAL ISSUE',
        backAuthority: 'INTERNATIONAL ORDER\nOF CLOWNS',
        backHeading: 'YOUR RIGHT OF NOMINATION',
        backBody: "As a Certified Clown, you hold one of the Order's most sacred privileges: the right to certify another goofball for official Clown status.",
        qrCaption: 'Scan to certify the next clown',
        backFooter: 'THE ORDER REVIEWS EVERY NOMINATION WITH\nEXTREME SILLINESS.',
        letterHeading: 'A LETTER FROM THE\nRINGMASTER',
        letterParagraphs: [
          'Being a Certified Clown is not a joke. It is a calling.',
          'Many will laugh. Few will understand what this certification cost:',
          'Years of committing to the bit when nobody asked.',
          'Unmatched confidence in completely absurd situations.',
          'Elite tiny-car parallel parking under pressure.',
          'Let the record reflect: you did not apply for this honor. The International Order of Clowns observed, deliberated, honked twice, and concluded unanimously that there was no alternative.',
          'Hear now a final caution. Beware of amateurs who act silly without proper licensure. Many claim to be funny, yet when asked for papers, fold like a cheap balloon animal.',
          'You are hereby licensed, certified, and authorized to perform acts of silliness in all 50 states. Carry your license with pride and reveal it whenever your antics are questioned.'
        ],
        letterSignoff: 'Honk responsibly,',
        letterSignature: 'Bobo J. Giggles',
        insideRightHeading: 'YOUR CLOWN\nLICENSE'
      },
      certificate: {
        header: 'INTERNATIONAL ORDER OF CLOWNS',
        sub: 'Certificate of Clownship',
        achieve: {
          'standard':     'is hereby recognized as a Certified Clown and entered into the International Registry.',
          'custom-giver': 'whose likeness and name are hereby entered into the International Registry as a Certified Clown.',
          'custom-anon':  'whose likeness and name are hereby entered into the International Registry as a Certified Clown.'
        },
        signatory: 'Bobo J. Giggles',
        signatoryTitle: 'Grand Ringmaster',
        qrCaptionHtml: 'Scan to certify<br/>the next clown',
        fileFallback: 'Filed by the Order',
        downloadPrefix: 'clown-cert-'
      },
      envelope: {
        sender: 'INTERNATIONAL ORDER OF CLOWNS',
        officialHtml: 'OFFICIAL<br>CLOWN BUSINESS<small>PENALTY FOR PRIVATE USE: PIE TO FACE</small>',
        orderLine: 'BY ORDER OF THE RINGMASTER',
        deliverLine: 'Deliver to the Certified',
        selfNote: 'Self-certified. Classic clown behavior.',
        anonNote: 'Nominated by a secret prankster',
        stdNote: 'Nominated by a fellow clown',
        warningHtml: 'DO NOT BEND<br>HANDLE WITH SILLINESS'
      }
    },

    bum: {
      id: 'bum',
      slug: '/bum',
      name: 'Certified Bum License',
      shortName: 'Bum',
      title: 'Goofy Licenses: Certify a Bum',
      description: 'Certify your friend with an official Department of Unemployed Affairs Certified Bum License. Zero motion, maximum excuses, printed on a real card and mailed to their door.',
      emoji: '🪪',
      authority: 'Department of Unemployed Affairs',
      authorityFull: 'Department of Unemployed Affairs',
      authorityShort: 'THE DEPARTMENT',
      authorityUpper: 'DEPARTMENT OF UNEMPLOYED AFFAIRS',
      licenceNo: 'BROKE-000-JOB',
      signatory: 'Barnaby Snooze',
      signatoryTitle: 'Deputy of Zero Motion',
      theme: {
        bg: '#edf2f4',
        bg2: '#ffffff',
        card: '#ffffff',
        gold: '#a92629',
        gold2: '#821c1e',
        cream: '#1c2c3e',
        muted: '#5b6c7d',
        line: 'rgba(34,62,92,.22)',
        ctaBg: '#f5c542',
        ctaText: '#231704',
        ctaShadow: '#c79312',
        eyebrowBg: '#223e5c',
        eyebrowText: '#ffffff',
        scene: 'dmv'
      },
      card: {
        TW: 1010,
        TH: 638,
        PHOTO_BOX: { x: 58, y: 193, w: 232, h: 279, r: 11 },
        QR_BOX: { x: 805, y: 18, w: 132, h: 132, pad: 6, r: 10, border: '#b9c6d2' },
        FIELDS: {
          name: {
            x: 451, w: 295, base: 222, max: 27,
            font: '700 {size}px "Fredoka","Inter",-apple-system,sans-serif',
            color: '#141a24', align: 'left', source: 'recipient'
          },
          recipient: {
            x: 546, w: 400, base: 574, max: 46,
            font: '{size}px "Pinyon Script",cursive',
            color: '#16243e', align: 'center', source: 'recipient',
            byVariant: {
              'custom-giver': { x: 506, w: 226, base: 574, max: 42 },
              'custom-anon':  { x: 546, w: 400, base: 574, max: 46 }
            }
          },
          giver: {
            x: 755, w: 226, base: 574, max: 42,
            font: '{size}px "Pinyon Script",cursive',
            color: '#16243e', align: 'center', source: 'giver',
            variantOnly: 'custom-giver'
          }
        },
        TPL: {
          'standard':     '/goofy/images/bum/product-standard.png',
          'custom-giver': '/goofy/images/bum/bg-custom-giver.png',
          'custom-anon':  '/goofy/images/bum/bg-custom-anon.png'
        },
        carousel: [
          { src: '/goofy/images/bum/product-standard.png', alt: 'Standard Certified Bum License: Barnaby Snooze' },
          { src: '/goofy/images/bum/product-custom-giver.png', alt: 'Custom Certified Bum License with giver credit' },
          { src: '/goofy/images/bum/product-custom-anon.png', alt: 'Custom anonymous Certified Bum License example' },
          { src: '/goofy/images/bum/product-template-giver.png', alt: 'Custom Certified Bum License template, your photo here' },
          { src: '/goofy/images/bum/product-template-anon.png', alt: 'Anonymous Certified Bum License template, your photo here' }
        ],
        optionThumbs: {
          standard: '/goofy/images/bum/product-standard.png',
          custom:   '/goofy/images/bum/product-custom-giver.png'
        },
        variantLabels: {
          'standard':     'Certified Bum License, Standard filing',
          'custom-giver': 'Certified Bum License, Custom filing (with giver credit)',
          'custom-anon':  'Certified Bum License, Custom filing (anonymous)'
        },
        captions: {
          'standard':     '★ Live preview: the Standard Barnaby Sloth kit, zero effort required.',
          'custom-giver': '★ Live preview: their photo, their name, presented by you.',
          'custom-anon':  '★ Live preview: their photo, their name, anonymous roast.'
        },
        standardDesc: 'Barnaby Snooze certified kit. No photo, no names, pure freeloader bureaucracy.',
        customDesc: 'Their photo & name on the license. Presented by you, or roast them anonymously.'
      },
      ui: {
        brandSub: 'DEPARTMENT OF UNEMPLOYED AFFAIRS',
        introLine: 'DEPARTMENT OF UNEMPLOYED AFFAIRS',
        introMain: 'NO FUNDS DETECTED',
        introStamp: '★ CERTIFIED BUM ★',
        eyebrow: '★ DEPARTMENT OF UNEMPLOYED AFFAIRS ★',
        h1Html: 'Someone you know is a Certified <span class="hl">Bum.</span> Make it official.',
        subtitleHtml: 'Pick a license below, add your favorite freeloader, watch it render live. The <b>processing fee</b> is the only thing charged.',
        lineupCaption: '★ The lineup: pick their citation tier on the right.',
        giverPlaceholder: 'e.g. Roommate Zach',
        nomPlaceholder: 'e.g. Marcus',
        anonNote: 'No giver on the license. The Department keeps your secret (and your $20). Same $8.95.',
        selfNomHtml: '🪪 <b>File on myself</b> (mail the kit straight to me)',
        reviewTitle: 'File it with the Department',
        crawlKicker: 'DEPARTMENT OF UNEMPLOYED AFFAIRS',
        crawlTitleHtml: 'NOTICE OF<br/>CERTIFICATION',
        crawlParagraphs: [
          'Following an exhaustive review of unpaid Venmo requests, unanswered group texts, and suspiciously empty fridges, the Department has reached a verdict.',
          'Your zero motion has been verified. Your excuses have been logged. You are officially a Certified Bum in all 50 states.',
          'And with Professional Freeloader status comes one sole privilege: the RIGHT OF NOMINATION.',
          'Report another bro who eats your food, never pays gas, and always says "check coming Friday."',
          'Name them below, and the Department will mail their official citation directly to their door. No motion. No shame.'
        ],
        qrModalTitle: '🪪 Official Citation Issued',
        qrModalBody: "You're officially a Certified Bum. Now you get to snitch on the next freeloader, and the Department mails them their license.",
        qrModalCta: 'Report a bum →',
        qrModalNote: 'From {price}, the processing fee.',
        faq: [
          ['What does the processing fee cover?', 'The fee IS the price: $4.95 Standard, $8.95 Custom, stamp-mail delivery included. Want tracking? Tracked shipping is an optional upgrade at checkout. No other fees, ever.'],
          ['What comes in the Certified Bum kit?', 'The printed PVC Certified Bum License card, the folded "The Bum Code" handbook, and a 6×4 Certificate of Zero Motion mailed directly to your nominee.'],
          ['Who gets the kit, me or them?', "Them. You pay the fee and enter their name and mailing address. They'll actually have to walk to the mailbox for this one."],
          ['Can I send it anonymously?', 'Yes. Flip "Presented by" to "Stay anonymous." No giver name prints on the card, so they have to guess which bro roasted them.'],
          ['Who is Barnaby Snooze?', 'Deputy of Zero Motion at the Department of Unemployed Affairs, License No. BROKE-000-JOB, reigning champion of "I forgot my wallet."'],
          ['How long does Department processing take?', '2 to 3 business days of printing, plus 3 to 5 days of USPS mail (still faster than waiting for them to pay you back).'],
          ['Can I certify myself?', 'Yes. Honestly, certifying yourself as a Certified Bum is peak self-awareness. Tick the box.']
        ]
      },
      success: {
        titlePrefix: 'Bum Citation',
        verifyingH1: 'FILING WITH<br/>THE DEPARTMENT…',
        verifyingSub: 'The clerks are stamping NO FUNDS on their permanent record. One moment.',
        confirmedH1: 'CERTIFIED BUM<br/>FILED! ★',
        confirmedCopyHtml: 'The Department of Unemployed Affairs has accepted your filing. The <b>Certified Bum License kit</b> will be printed, sealed, and mailed to your nominee. Watch that mailbox.',
        filingLabel: 'DEPARTMENT FILING NUMBER',
        step1Html: '🖨️ The Department prints the certified bum license <b>(2 to 3 business days)</b>.',
        step2Html: '📮 The kit is sealed, stamped, and mailed to <b>your nominee</b>.',
        againCta: '🪪 Report another Bum →'
      },
      booklet: {
        borderColor: '#9e2124',
        frontTitle: 'THE\nBUM\nCODE',
        frontSubtitle: 'Official Handbook of the Department\nof Unemployed Affairs',
        backIssue: 'OFFICIAL ISSUE',
        backAuthority: 'DEPARTMENT OF\nUNEMPLOYED AFFAIRS',
        backHeading: 'YOUR RIGHT OF NOMINATION',
        backBody: 'As a Certified Bum, you hold one official privilege: the right to expose another freeloader and have the Department mail them their own license.',
        qrCaption: 'Scan to report the next bum',
        backFooter: 'THE DEPARTMENT REVIEWS EVERY FILING\nWHENEVER SOMEONE CLOCKS IN.',
        letterHeading: 'A LETTER FROM THE\nDEPUTY DIRECTOR',
        letterParagraphs: [
          'Being a Certified Bum is not a phase. It is a lifestyle.',
          'Many will judge. Few will understand the sheer audacity this certification requires:',
          'Years of saying "check coming Friday" every single Tuesday.',
          'Elite skill at eating your roommate\'s leftovers and acting shocked when they\'re gone.',
          'Asking for a ride across town and paying strictly in vibes.',
          'Let the record reflect: you certainly did not apply for this honor, because that would have required filling out an application. The Department reviewed the evidence and concluded unanimously that there was no alternative.',
          'Hear now a final caution. Under penalty of actually splitting the bill, you are hereby advised never to borrow $20 without displaying this license first.',
          'Carry your Certified Bum License with pride, and produce it whenever your friends ask why you forgot your wallet again.'
        ],
        letterSignoff: 'No motion. No shame.',
        letterSignature: 'Barnaby Snooze',
        insideRightHeading: 'YOUR BUM\nLICENSE'
      },
      certificate: {
        header: 'DEPARTMENT OF UNEMPLOYED AFFAIRS',
        sub: 'Certificate of Zero Motion',
        achieve: {
          'standard':     'is hereby recognized as a Certified Bum and entered into the National Freeloader Registry.',
          'custom-giver': 'whose likeness and name are hereby entered into the National Freeloader Registry as a Certified Bum.',
          'custom-anon':  'whose likeness and name are hereby entered into the National Freeloader Registry as a Certified Bum.'
        },
        signatory: 'Barnaby Snooze',
        signatoryTitle: 'Deputy of Zero Motion',
        qrCaptionHtml: 'Scan to report<br/>the next bum',
        fileFallback: 'Filed by the Department',
        downloadPrefix: 'bum-cert-'
      },
      envelope: {
        sender: 'DEPARTMENT OF UNEMPLOYED AFFAIRS',
        officialHtml: 'OFFICIAL<br>UNEMPLOYED BUSINESS<small>PENALTY FOR PRIVATE USE: GET A JOB</small>',
        orderLine: 'BY ORDER OF THE DEPARTMENT',
        deliverLine: 'Deliver to the Unemployed',
        selfNote: 'Self-reported. Zero motion, total honesty.',
        anonNote: 'Reported by an anonymous bro',
        stdNote: 'Reported by a concerned friend',
        warningHtml: 'DO NOT LEND MONEY<br>HANDLE WITH ZERO MOTION'
      }
    }
  };

  function normalize(id) {
    var k = String(id || '').trim().toLowerCase();
    if (!k || k === 'goofy') return 'goat';
    return SPECS[k] ? k : 'goat';
  }

  function has(id) {
    var k = String(id || '').trim().toLowerCase();
    return k === 'goofy' || !!SPECS[k];
  }

  function get(id) {
    if (id && typeof id === 'object' && id.card) return id; // runtime/AI spec passthrough
    return SPECS[normalize(id)];
  }

  function list() {
    return Object.keys(SPECS).map(function (k) { return SPECS[k]; });
  }

  // Detect active line from ?line=<id> first, then URL path (/clown, /goat, …).
  function detectFromPath(loc) {
    loc = loc || (typeof window !== 'undefined' ? window.location : null);
    if (!loc) return 'goat';
    try {
      var qs = new URLSearchParams(loc.search || '');
      var qLine = (qs.get('line') || '').trim().toLowerCase();
      if (qLine && has(qLine)) return normalize(qLine);
    } catch (e) {}
    var seg = String(loc.pathname || '').replace(/^\/+/, '').split('/')[0].toLowerCase();
    if (seg && has(seg)) return normalize(seg);
    return 'goat';
  }

  // Register a dynamic / AI-generated line spec at runtime (Process 2 hook).
  function register(spec) {
    if (!spec || !spec.id) return null;
    SPECS[String(spec.id).toLowerCase()] = spec;
    return spec;
  }

  root.GOOFY_LINE_SPECS = {
    get: get,
    has: has,
    list: list,
    normalize: normalize,
    detectFromPath: detectFromPath,
    register: register,
    specs: SPECS
  };
})(typeof window !== 'undefined' ? window : this);
