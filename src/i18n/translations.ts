import { LanguageCode } from '../types/mineagain';

export interface Translations {
  tagline: string;
  nav: {
    home: string;
    reportLost: string;
    reportFound: string;
    discover: string;
    howItWorks: string;
    myReports: string;
    memoryClues: string;
    assistant: string;
    settings: string;
    signIn: string;
    signOut: string;
    admin: string;
  };
  hero: {
    heading: string;
    subheading: string;
    ctaLost: string;
    ctaFound: string;
    searchPlaceholder: string;
    searchButton: string;
    memoryCluesLink: string;
  };
  sections: {
    statsTitle: string;
    statsDisclaimer: string;
    recentTitle: string;
    recentSubtitle: string;
    stepsTitle: string;
    stepsSubtitle: string;
    step1Title: string;
    step1Body: string;
    step2Title: string;
    step2Body: string;
    step3Title: string;
    step3Body: string;
    testimonialsTitle: string;
    testimonialsDisclaimer: string;
  };
  forms: {
    lostTitle: string;
    lostSubtitle: string;
    foundTitle: string;
    foundSubtitle: string;
    itemName: string;
    category: string;
    description: string;
    dateLost: string;
    dateFound: string;
    location: string;
    color: string;
    identifyingFeatures: string;
    uploadPhoto: string;
    contactPref: string;
    contactValue: string;
    privacyNotice: string;
    submitLost: string;
    submitFound: string;
  };
  statuses: {
    request_sent: string;
    verification_pending: string;
    approved: string;
    recovered: string;
    rejected: string;
  };
  memoryClues: {
    title: string;
    subtitle: string;
    q1: string;
    q2: string;
    q3: string;
    q4: string;
    generate: string;
    useInReport: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, Translations> = {
  en: {
    tagline: 'Lost it. Find it. Make it yours again.',
    nav: {
      home: 'Dashboard',
      reportLost: 'Report Lost',
      reportFound: 'Report Found',
      discover: 'Discover Matches',
      howItWorks: 'How It Works',
      myReports: 'My Reports',
      memoryClues: 'Memory Clues',
      assistant: 'AI Assistant',
      settings: 'Settings',
      signIn: 'Sign In',
      signOut: 'Sign Out',
      admin: 'Moderation',
    },
    hero: {
      heading: "Lost something? Let's bring it back.",
      subheading:
        'MineAgain pairs Gemini visual and contextual SmartMatch with Memory Clues and private ownership verification so lost belongings find their rightful owners safely.',
      ctaLost: 'I Lost Something',
      ctaFound: 'I Found Something',
      searchPlaceholder: 'Search by item name, colour, category, or neighbourhood…',
      searchButton: 'Search Belongings',
      memoryCluesLink: 'Cannot remember where you lost it? Try Memory Clues',
    },
    sections: {
      statsTitle: 'Built for calm, trustworthy recoveries',
      statsDisclaimer: 'Clearly labelled sample demo figures illustrating platform benchmarks',
      recentTitle: 'Recently reported belongings',
      recentSubtitle: 'Live Firestore reports combined with clearly labelled sample listings',
      stepsTitle: 'Three calm steps from missing to yours again',
      stepsSubtitle: 'Report cleanly, let SmartMatch surface similarities, and verify ownership privately.',
      step1Title: '01. Report',
      step1Body:
        'Log clear visible details, an optional photo, and approximate location. Your private contact info is isolated and never shown publicly.',
      step2Title: '02. Match',
      step2Body:
        'Gemini SmartMatch compares photos, colours, locations, and dates to highlight possible matches with transparent reasons—never false certainty.',
      step3Title: '03. Recover',
      step3Body:
        'Owners answer private identifying questions sealed from the finder. Track every stage from Request Sent to Recovered.',
      testimonialsTitle: 'Stories of safe reunions',
      testimonialsDisclaimer: 'Sample community stories for hackathon demonstration',
    },
    forms: {
      lostTitle: 'Report a Lost Belonging',
      lostSubtitle:
        'Describe visible traits clearly while holding back one secret detail for private ownership verification later.',
      foundTitle: 'Report a Found Belonging',
      foundSubtitle:
        'Thank you for helping someone out. Share only visible cues publicly and set private verification questions.',
      itemName: 'Item name',
      category: 'Item category',
      description: 'Detailed description',
      dateLost: 'Date lost',
      dateFound: 'Date found',
      location: 'Approximate location',
      color: 'Colour & finish',
      identifyingFeatures: 'Visible identifying features',
      uploadPhoto: 'Upload item photograph',
      contactPref: 'Private contact preference',
      contactValue: 'Private email or phone (never displayed publicly)',
      privacyNotice:
        'Your private contact details are stored in a restricted subcollection and are never shown on public listings.',
      submitLost: 'Publish Lost Report',
      submitFound: 'Publish Found Report',
    },
    statuses: {
      request_sent: 'Request Sent',
      verification_pending: 'Verification Pending',
      approved: 'Approved',
      recovered: 'Recovered',
      rejected: 'Declined',
    },
    memoryClues: {
      title: 'Memory Clues Detective',
      subtitle: 'Answer four quick questions and let MineAgain map the most probable spots to retrace.',
      q1: 'Where did you last see it?',
      q2: 'Which places did you visit afterwards?',
      q3: 'Were you travelling or commuting?',
      q4: 'What were you doing when you last had it?',
      generate: 'Generate Location Clues',
      useInReport: 'Prefill Lost Report with These Clues',
    },
  },
  te: {
    tagline: 'పోగొట్టుకున్నది వెతకండి. తిరిగి మీదిగా చేసుకోండి.',
    nav: {
      home: 'డాష్‌బోర్డ్',
      reportLost: 'పోయినవి నమోదు',
      reportFound: 'దొరికినవి నమోదు',
      discover: 'మ్యాచ్‌లు చూడండి',
      howItWorks: 'ఎలా పనిచేస్తుంది',
      myReports: 'నా నివేదికలు',
      memoryClues: 'మెమరీ క్లూస్',
      assistant: 'AI సహాయకుడు',
      settings: 'సెట్టింగ్స్',
      signIn: 'సైన్ ఇన్',
      signOut: 'సైన్ అవుట్',
      admin: 'మోడరేషన్',
    },
    hero: {
      heading: 'ఏదైనా పోగొట్టుకున్నారా? దాన్ని తిరిగి తెద్దాం.',
      subheading:
        'MineAgain మీ పోయిన వస్తువులను సురక్షితంగా తిరిగి పొందడానికి Gemini SmartMatch, Memory Clues మరియు ప్రైవేట్ యాజమాన్య ధృవీకరణను అందిస్తుంది.',
      ctaLost: 'నేను వస్తువు పోగొట్టుకున్నాను',
      ctaFound: 'నాకు ఒక వస్తువు దొరికింది',
      searchPlaceholder: 'వస్తువు పేరు, రంగు లేదా ప్రాంతం ద్వారా వెతకండి…',
      searchButton: 'వెతకండి',
      memoryCluesLink: 'ఎక్కడ పోగొట్టుకున్నారో గుర్తులేదా? Memory Clues ప్రయత్నించండి',
    },
    sections: {
      statsTitle: 'నమ్మకమైన రికవరీ వేదిక',
      statsDisclaimer: 'ప్రదర్శన కోసం స్పష్టంగా లేబుల్ చేయబడిన నమూనా గణాంకాలు',
      recentTitle: 'ఇటీవల నమోదైన వస్తువులు',
      recentSubtitle: 'లైవ్ Firestore నివేదికలు మరియు స్పష్టంగా గుర్తించిన నమూనా జాబితాలు',
      stepsTitle: 'మూడు సులభ దశల్లో మీ వస్తువు తిరిగి మీ చేతికి',
      stepsSubtitle: 'నమోదు చేయండి, SmartMatch తో పోల్చండి, ప్రైవేట్‌గా ధృవీకరించండి.',
      step1Title: '01. నమోదు',
      step1Body:
        'స్పష్టమైన వివరాలు, ఫోటో మరియు సుమారు ప్రదేశాన్ని నమోదు చేయండి. మీ ప్రైవేట్ ఫోన్/ఇమెయిల్ ఎప్పుడూ బహిరంగంగా చూపబడదు.',
      step2Title: '02. మ్యాచ్',
      step2Body:
        'Gemini SmartMatch ఫోటోలు, రంగులు, తేదీలు మరియు ప్రదేశాలను పోల్చి సంభావ్య మ్యాచ్‌లను కారణాలతో చూపిస్తుంది.',
      step3Title: '03. రికవరీ',
      step3Body:
        'యజమాని ప్రైవేట్ ప్రశ్నలకు సమాధానం ఇచ్చి సురక్షితంగా వస్తువును తిరిగి పొందవచ్చు.',
      testimonialsTitle: 'సురక్షిత రికవరీ అనుభవాలు',
      testimonialsDisclaimer: 'ప్రదర్శన కోసం నమూనా వినియోగదారు అనుభవాలు',
    },
    forms: {
      lostTitle: 'పోయిన వస్తువును నమోదు చేయండి',
      lostSubtitle: 'బయట కనిపించే వివరాలను నమోదు చేయండి; రహస్య గుర్తులను ధృవీకరణ కోసం దాచి ఉంచండి.',
      foundTitle: 'దొరికిన వస్తువును నమోదు చేయండి',
      foundSubtitle: 'ఇతరులకు సహాయం చేస్తున్నందుకు ధన్యవాదాలు. వ్యక్తిగత వివరాలు బహిరంగంగా పెట్టవద్దు.',
      itemName: 'వస్తువు పేరు',
      category: 'వర్గం',
      description: 'వివరణ',
      dateLost: 'పోయిన తేదీ',
      dateFound: 'దొరికిన తేదీ',
      location: 'సుమారు ప్రదేశం',
      color: 'రంగు',
      identifyingFeatures: 'గుర్తింపు లక్షణాలు',
      uploadPhoto: 'వస్తువు ఫోటో అప్‌లోడ్ చేయండి',
      contactPref: 'సంప్రదింపు ప్రాధాన్యత',
      contactValue: 'ప్రైవేట్ ఇమెయిల్ లేదా ఫోన్ (బహిరంగంగా చూపబడదు)',
      privacyNotice: 'మీ వ్యక్తిగత సంప్రదింపు వివరాలు సురక్షితంగా దాచబడతాయి.',
      submitLost: 'పోయిన నివేదిక పంపండి',
      submitFound: 'దొరికిన నివేదిక పంపండి',
    },
    statuses: {
      request_sent: 'అభ్యర్థన పంపబడింది',
      verification_pending: 'ధృవీకరణ పెండింగ్',
      approved: 'ఆమోదించబడింది',
      recovered: 'తిరిగి పొందబడింది',
      rejected: 'తిరస్కరించబడింది',
    },
    memoryClues: {
      title: 'Memory Clues డిటెక్టివ్',
      subtitle: 'నాలుగు ప్రశ్నలకు సమాధానం ఇవ్వండి — మీ వస్తువు ఎక్కడ ఉండి ఉండవచ్చో మేము సూచనలు ఇస్తాము.',
      q1: 'మీరు చివరిసారిగా దాన్ని ఎక్కడ చూశారు?',
      q2: 'ఆ తర్వాత మీరు ఏ ప్రదేశాలకు వెళ్లారు?',
      q3: 'మీరు ప్రయాణం చేస్తున్నారా?',
      q4: 'చివరిసారి మీ వద్ద ఉన్నప్పుడు మీరు ఏమి చేస్తున్నారు?',
      generate: 'ప్రదేశ సూచనలు పొందండి',
      useInReport: 'ఈ వివరాలతో పోయిన నివేదిక నింపండి',
    },
  },
  hi: {
    tagline: 'खोया है? खोजें और फिर से अपना बनाएं।',
    nav: {
      home: 'डैशबोर्ड',
      reportLost: 'खोया दर्ज करें',
      reportFound: 'मिला दर्ज करें',
      discover: 'मैच खोजें',
      howItWorks: 'यह कैसे काम करता है',
      myReports: 'मेरी रिपोर्ट्स',
      memoryClues: 'मेमोरी क्लूज़',
      assistant: 'AI सहायक',
      settings: 'सेटिंग्स',
      signIn: 'साइन इन',
      signOut: 'साइन आउट',
      admin: 'मॉडरेशन',
    },
    hero: {
      heading: 'कुछ खो गया है? आइए उसे वापस लाएं।',
      subheading:
        'MineAgain आपकी खोई हुई चीज़ों को सुरक्षित रूप से वापस पाने के लिए Gemini SmartMatch, Memory Clues और निजी स्वामित्व सत्यापन को जोड़ता है।',
      ctaLost: 'मेरा सामान खो गया',
      ctaFound: 'मुझे सामान मिला है',
      searchPlaceholder: 'सामान का नाम, रंग, श्रेणी या स्थान खोजें…',
      searchButton: 'खोजें',
      memoryCluesLink: 'याद नहीं कहाँ खोया? Memory Clues आज़माएँ',
    },
    sections: {
      statsTitle: 'विश्वसनीय और सुरक्षित रिकवरी के लिए निर्मित',
      statsDisclaimer: 'प्लेटफ़ॉर्म प्रदर्शन के लिए स्पष्ट रूप से लेबल किए गए नमूना आंकड़े',
      recentTitle: 'हाल ही में दर्ज सामान',
      recentSubtitle: 'लाइव Firestore रिपोर्ट और स्पष्ट रूप से लेबल किए गए नमूना आइटम',
      stepsTitle: 'तीन सरल चरणों में सुरक्षित वापसी',
      stepsSubtitle: 'रिपोर्ट दर्ज करें, SmartMatch से मिलान करें और निजी सत्यापन पूरा करें।',
      step1Title: '01. रिपोर्ट करें',
      step1Body:
        'सामान का स्पष्ट विवरण, फोटो और अनुमानित स्थान दर्ज करें। आपकी निजी संपर्क जानकारी कभी सार्वजनिक नहीं होती।',
      step2Title: '02. मैच करें',
      step2Body:
        'Gemini SmartMatch फोटो, रंग, तारीख और स्थान की तुलना करके संभावित मैच और उनके कारण दिखाता है।',
      step3Title: '03. वापस पाएं',
      step3Body:
        'असली मालिक निजी पहचान प्रश्नों के उत्तर देता है जो खोजने वाले से छिपे रहते हैं।',
      testimonialsTitle: 'सुरक्षित वापसी की कहानियाँ',
      testimonialsDisclaimer: 'हैकाथॉन प्रदर्शन के लिए नमूना कहानियाँ',
    },
    forms: {
      lostTitle: 'खोए हुए सामान की रिपोर्ट करें',
      lostSubtitle: 'दृश्य विवरण साझा करें और सत्यापन के लिए एक गुप्त पहचान अपने पास रखें।',
      foundTitle: 'मिले हुए सामान की रिपोर्ट करें',
      foundSubtitle: 'मदद करने के लिए धन्यवाद। निजी दस्तावेज़ों की जानकारी सार्वजनिक न करें।',
      itemName: 'सामान का नाम',
      category: 'श्रेणी',
      description: 'विस्तृत विवरण',
      dateLost: 'खोने की तारीख',
      dateFound: 'मिलने की तारीख',
      location: 'अनुमानित स्थान',
      color: 'रंग और बनावट',
      identifyingFeatures: 'पहचान के चिन्ह',
      uploadPhoto: 'सामान की फोटो अपलोड करें',
      contactPref: 'निजी संपर्क प्राथमिकता',
      contactValue: 'निजी ईमेल या फ़ोन (कभी सार्वजनिक नहीं दिखेगा)',
      privacyNotice: 'आपकी संपर्क जानकारी सुरक्षित रूप से अलग रखी जाती है और कभी सार्वजनिक नहीं होती।',
      submitLost: 'खोई रिपोर्ट प्रकाशित करें',
      submitFound: 'मिली रिपोर्ट प्रकाशित करें',
    },
    statuses: {
      request_sent: 'अनुरोध भेजा गया',
      verification_pending: 'सत्यापन लंबित',
      approved: 'स्वीकृत',
      recovered: 'वापस मिल गया',
      rejected: 'अस्वीकृत',
    },
    memoryClues: {
      title: 'Memory Clues जासूस',
      subtitle: 'चार आसान सवालों के जवाब दें और संभावित स्थान पता करें।',
      q1: 'आपने इसे आखिरी बार कहाँ देखा था?',
      q2: 'उसके बाद आप किन जगहों पर गए?',
      q3: 'क्या आप यात्रा कर रहे थे?',
      q4: 'जब यह आखिरी बार आपके पास था, तब आप क्या कर रहे थे?',
      generate: 'स्थान सुराग बनाएं',
      useInReport: 'इन सुरागों से खोई रिपोर्ट भरें',
    },
  },
};
