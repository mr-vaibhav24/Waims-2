import type { RagEvalPair, RagEvalReport } from '@waims/types';
import { RagHybridRetriever } from './retriever';
import { chunkDocument } from './chunker';

/**
 * 50 Bilingual Evaluation Q&A Pairs (25 English, 25 Hindi)
 * Across published academic, literary, and scientific domains.
 */
export const EVAL_DATASET: RagEvalPair[] = [
  // --- 25 ENGLISH EVALUATION PAIRS ---
  {
    id: 'eval-en-01',
    query: 'How does Vedic astronomy calculate planetary orbits and solar eclipses?',
    expectedBookId: 'book-vedic-astronomy',
    expectedKeywords: ['vedic', 'astronomy', 'eclipses', 'planetary', 'orbits'],
    language: 'en',
    category: 'Astronomy & History',
  },
  {
    id: 'eval-en-02',
    query: 'What are the core diagnostic principles in Charaka Samhita for tridosha balance?',
    expectedBookId: 'book-ayurvedic-medicine',
    expectedKeywords: ['charaka', 'samhita', 'tridosha', 'diagnostic', 'ayurveda'],
    language: 'en',
    category: 'Traditional Medicine',
  },
  {
    id: 'eval-en-03',
    query: 'Explain the fundamental rights guaranteed under Article 21 of the Indian Constitution.',
    expectedBookId: 'book-constitutional-law',
    expectedKeywords: ['constitution', 'article 21', 'liberty', 'fundamental', 'rights'],
    language: 'en',
    category: 'Law & Governance',
  },
  {
    id: 'eval-en-04',
    query: 'What architectural innovations characterized Mughal dome construction in Fatehpur Sikri?',
    expectedBookId: 'book-mughal-architecture',
    expectedKeywords: ['mughal', 'architecture', 'dome', 'fatehpur', 'sikri'],
    language: 'en',
    category: 'Art & Architecture',
  },
  {
    id: 'eval-en-05',
    query: 'How does precision drip irrigation improve water use efficiency in arid agricultural zones?',
    expectedBookId: 'book-agri-technology',
    expectedKeywords: ['drip', 'irrigation', 'water', 'agricultural', 'efficiency'],
    language: 'en',
    category: 'Agriculture',
  },
  {
    id: 'eval-en-06',
    query: 'What endangered flora and fauna are endemic to the Eastern Himalayan biodiversity hotspot?',
    expectedBookId: 'book-himalayan-ecology',
    expectedKeywords: ['himalayan', 'biodiversity', 'endemic', 'flora', 'hotspot'],
    language: 'en',
    category: 'Ecology & Environment',
  },
  {
    id: 'eval-en-07',
    query: 'Describe India national solar mission targets and grid parity milestones.',
    expectedBookId: 'book-renewable-energy',
    expectedKeywords: ['solar', 'mission', 'renewable', 'energy', 'grid'],
    language: 'en',
    category: 'Energy Policy',
  },
  {
    id: 'eval-en-08',
    query: 'What is the cryptographic security protocol underlying Unified Payments Interface UPI payments?',
    expectedBookId: 'book-fintech-systems',
    expectedKeywords: ['upi', 'payments', 'fintech', 'cryptographic', 'interface'],
    language: 'en',
    category: 'Computer Science & Fintech',
  },
  {
    id: 'eval-en-09',
    query: 'How did Panini Ashtadhyayi systematize Sanskrit phonetics and generative grammar rules?',
    expectedBookId: 'book-sanskrit-linguistics',
    expectedKeywords: ['panini', 'ashtadhyayi', 'grammar', 'sanskrit', 'linguistics'],
    language: 'en',
    category: 'Linguistics',
  },
  {
    id: 'eval-en-10',
    query: 'What are the expressional hasta mudras and rasa bhava theory in Bharatanatyam?',
    expectedBookId: 'book-classical-dance',
    expectedKeywords: ['bharatanatyam', 'mudras', 'rasa', 'bhava', 'dance'],
    language: 'en',
    category: 'Performing Arts',
  },
  {
    id: 'eval-en-11',
    query: 'What do Harappan steatite seals reveal about trade routes in the Indus Valley Civilization?',
    expectedBookId: 'book-indus-civilization',
    expectedKeywords: ['harappan', 'seals', 'indus', 'trade', 'civilization'],
    language: 'en',
    category: 'Archaeology & History',
  },
  {
    id: 'eval-en-12',
    query: 'How did ISRO Chandrayaan mission achieve soft landing near the lunar south pole?',
    expectedBookId: 'book-space-missions',
    expectedKeywords: ['isro', 'chandrayaan', 'lunar', 'soft landing', 'space'],
    language: 'en',
    category: 'Aerospace & Science',
  },
  {
    id: 'eval-en-13',
    query: 'What are the mathematical axioms of Sutras in Vedic Mathematics for mental calculation?',
    expectedBookId: 'book-vedic-mathematics',
    expectedKeywords: ['vedic', 'mathematics', 'sutras', 'calculation', 'multiplication'],
    language: 'en',
    category: 'Mathematics',
  },
  {
    id: 'eval-en-14',
    query: 'How does morphosyntactic tokenization handle Devanagari compound words in NLP pipelines?',
    expectedBookId: 'book-indic-nlp',
    expectedKeywords: ['devanagari', 'tokenization', 'indic', 'nlp', 'language'],
    language: 'en',
    category: 'Artificial Intelligence',
  },
  {
    id: 'eval-en-15',
    query: 'What traditional stepwells and Johad systems prevent drought in rural Rajasthan?',
    expectedBookId: 'book-water-conservation',
    expectedKeywords: ['stepwells', 'johad', 'water', 'conservation', 'rajasthan'],
    language: 'en',
    category: 'Water Management',
  },
  {
    id: 'eval-en-16',
    query: 'How do self-help groups empower women through rural microfinance credit cooperatives?',
    expectedBookId: 'book-rural-economics',
    expectedKeywords: ['microfinance', 'self-help', 'rural', 'empowerment', 'credit'],
    language: 'en',
    category: 'Economics & Sociology',
  },
  {
    id: 'eval-en-17',
    query: 'What are the epistemological valid sources of knowledge pramanas in Nyaya philosophy?',
    expectedBookId: 'book-indian-philosophy',
    expectedKeywords: ['pramanas', 'nyaya', 'philosophy', 'epistemology', 'knowledge'],
    language: 'en',
    category: 'Philosophy',
  },
  {
    id: 'eval-en-18',
    query: 'Describe the brocade weaving and zari craftsmanship techniques of Varanasi sarees.',
    expectedBookId: 'book-textile-heritage',
    expectedKeywords: ['varanasi', 'zari', 'weaving', 'brocade', 'textile'],
    language: 'en',
    category: 'Cultural Heritage',
  },
  {
    id: 'eval-en-19',
    query: 'What atmospheric pressure shifts drive the Southwest Indian monsoon rainfall cycle?',
    expectedBookId: 'book-meteorology-climate',
    expectedKeywords: ['monsoon', 'meteorology', 'southwest', 'rainfall', 'pressure'],
    language: 'en',
    category: 'Meteorology & Climate',
  },
  {
    id: 'eval-en-20',
    query: 'How does Aadhaar digital public infrastructure handle privacy and authentication?',
    expectedBookId: 'book-digital-infrastructure',
    expectedKeywords: ['aadhaar', 'digital public infrastructure', 'dpi', 'authentication', 'privacy'],
    language: 'en',
    category: 'Public Technology',
  },
  {
    id: 'eval-en-21',
    query: 'What rust-resistant metallurgical alloy was used in the ancient Iron Pillar of Delhi?',
    expectedBookId: 'book-ancient-metallurgy',
    expectedKeywords: ['iron pillar', 'metallurgy', 'rust', 'corrosion', 'alloy'],
    language: 'en',
    category: 'Materials Science & History',
  },
  {
    id: 'eval-en-22',
    query: 'How do Yakshagana folk theatrical traditions combine costume, dance, and dialogue?',
    expectedBookId: 'book-folk-theatre',
    expectedKeywords: ['yakshagana', 'theatre', 'folk', 'costume', 'performance'],
    language: 'en',
    category: 'Folk Traditions',
  },
  {
    id: 'eval-en-23',
    query: 'What carbon capture and biological sequestration methods mitigate thermal plant emissions?',
    expectedBookId: 'book-carbon-mitigation',
    expectedKeywords: ['carbon', 'capture', 'sequestration', 'emissions', 'mitigation'],
    language: 'en',
    category: 'Environmental Engineering',
  },
  {
    id: 'eval-en-24',
    query: 'How do multilingual digital classrooms enhance primary literacy in rural schools?',
    expectedBookId: 'book-education-reform',
    expectedKeywords: ['education', 'literacy', 'rural', 'classrooms', 'schools'],
    language: 'en',
    category: 'Education',
  },
  {
    id: 'eval-en-25',
    query: 'What provisions in the Indian Patents Act balance pharmaceutical innovation and public health?',
    expectedBookId: 'book-patent-jurisprudence',
    expectedKeywords: ['patents', 'pharmaceutical', 'public health', 'section 3d', 'intellectual property'],
    language: 'en',
    category: 'Intellectual Property',
  },

  // --- 25 HINDI EVALUATION PAIRS ---
  {
    id: 'eval-hi-01',
    query: 'वैदिक खगोलशास्त्र में सूर्य ग्रहण और चंद्र ग्रहण की गणना कैसे की जाती है?',
    expectedBookId: 'book-vedic-astronomy',
    expectedKeywords: ['वैदिक', 'खगोलशास्त्र', 'ग्रहण', 'गणना', 'सूर्य'],
    language: 'hi',
    category: 'खगोलशास्त्र',
  },
  {
    id: 'eval-hi-02',
    query: 'चरक संहिता में त्रिदोष वात पित्त कफ के संतुलन के मुख्य नियम क्या हैं?',
    expectedBookId: 'book-ayurvedic-medicine',
    expectedKeywords: ['चरक', 'संहिता', 'त्रिदोष', 'वात', 'पित्त', 'कफ'],
    language: 'hi',
    category: 'आयुर्वेद एवं स्वास्थ्य',
  },
  {
    id: 'eval-hi-03',
    query: 'भारतीय संविधान के अनुच्छेद 21 के तहत जीवन और व्यक्तिगत स्वतंत्रता का अधिकार क्या है?',
    expectedBookId: 'book-constitutional-law',
    expectedKeywords: ['संविधान', 'अनुच्छेद 21', 'स्वतंत्रता', 'अधिकार', 'जीवन'],
    language: 'hi',
    category: 'विधि एवं संविधान',
  },
  {
    id: 'eval-hi-04',
    query: 'फतेहपुर सीकरी के महलों और गुंबदों में मुगल स्थापत्य कला की क्या विशेषताएं हैं?',
    expectedBookId: 'book-mughal-architecture',
    expectedKeywords: ['मुगल', 'स्थापत्य', 'फतेहपुर', 'सीकरी', 'गुंबद'],
    language: 'hi',
    category: 'स्थापत्य कला',
  },
  {
    id: 'eval-hi-05',
    query: 'सूखे क्षेत्रों में ड्रिप सिंचाई तकनीक से जल संरक्षण और फसल उत्पादकता कैसे बढ़ती है?',
    expectedBookId: 'book-agri-technology',
    expectedKeywords: ['ड्रिप', 'सिंचाई', 'जल', 'कृषि', 'उत्पादकता'],
    language: 'hi',
    category: 'कृषि विज्ञान',
  },
  {
    id: 'eval-hi-06',
    query: 'पूर्वी हिमालय के जैव विविधता हॉटस्पॉट में पाए जाने वाले दुर्लभ जीव-जंतु कौन से हैं?',
    expectedBookId: 'book-himalayan-ecology',
    expectedKeywords: ['हिमालय', 'जैव विविधता', 'हॉटस्पॉट', 'पारिस्थितिकी'],
    language: 'hi',
    category: 'पर्यावरण एवं पारिस्थितिकी',
  },
  {
    id: 'eval-hi-07',
    query: 'भारत के राष्ट्रीय सौर मिशन के प्रमुख लक्ष्य और नवीकरणीय ऊर्जा नीतियां क्या हैं?',
    expectedBookId: 'book-renewable-energy',
    expectedKeywords: ['सौर', 'ऊर्जा', 'नवीकरणीय', 'मिशन', 'नीति'],
    language: 'hi',
    category: 'ऊर्जा एवं नीति',
  },
  {
    id: 'eval-hi-08',
    query: 'यूपीआई भुगतान प्रणाली की तकनीकी संरचना और डिजिटल सुरक्षा प्रोटोकॉल कैसे काम करते हैं?',
    expectedBookId: 'book-fintech-systems',
    expectedKeywords: ['यूपीआई', 'भुगतान', 'डिजिटल', 'सुरक्षा', 'संरचना'],
    language: 'hi',
    category: 'कंप्यूटर विज्ञान एवं फिनटेक',
  },
  {
    id: 'eval-hi-09',
    query: 'महर्षि पाणिनि की अष्टाध्यायी में संस्कृत व्याकरण और ध्वनि विज्ञान के क्या नियम हैं?',
    expectedBookId: 'book-sanskrit-linguistics',
    expectedKeywords: ['पाणिनि', 'अष्टाध्यायी', 'व्याकरण', 'संस्कृत', 'सूत्र'],
    language: 'hi',
    category: 'भाषाविज्ञान',
  },
  {
    id: 'eval-hi-10',
    query: 'भरतनाट्यम नृत्य में हस्त मुद्राएं और नवरस भाव सिद्धांत का क्या महत्व है?',
    expectedBookId: 'book-classical-dance',
    expectedKeywords: ['भरतनाट्यम', 'मुद्राएं', 'नवरस', 'नृत्य', 'भाव'],
    language: 'hi',
    category: 'नृत्य एवं कला',
  },
  {
    id: 'eval-hi-11',
    query: 'सिंधु घाटी सभ्यता की मुहरों से प्राचीन व्यापारिक मार्गों के बारे में क्या जानकारी मिलती है?',
    expectedBookId: 'book-indus-civilization',
    expectedKeywords: ['सिंधु', 'सभ्यता', 'मुहरें', 'व्यापार', 'हड़प्पा'],
    language: 'hi',
    category: 'पुरातत्व एवं इतिहास',
  },
  {
    id: 'eval-hi-12',
    query: 'इसरो के चंद्रयान मिशन ने चंद्रमा के दक्षिणी ध्रुव पर सॉफ्ट लैंडिंग कैसे सफल की?',
    expectedBookId: 'book-space-missions',
    expectedKeywords: ['इसरो', 'चंद्रयान', 'सॉफ्ट लैंडिंग', 'चंद्रमा', 'मिशन'],
    language: 'hi',
    category: 'अंतरिक्ष विज्ञान',
  },
  {
    id: 'eval-hi-13',
    query: 'वैदिक गणित के 16 सूत्रों से तीव्र गणना और गुणा करने की विधि क्या है?',
    expectedBookId: 'book-vedic-mathematics',
    expectedKeywords: ['वैदिक', 'गणित', 'सूत्र', 'गणना', 'गुणा'],
    language: 'hi',
    category: 'गणित',
  },
  {
    id: 'eval-hi-14',
    query: 'नेचुरल लैंग्वेज प्रोसेसिंग में देवनागरी लिपि के शब्दों का टोकनाइजेशन कैसे किया जाता है?',
    expectedBookId: 'book-indic-nlp',
    expectedKeywords: ['देवनागरी', 'टोकनाइजेशन', 'नेचुरल लैंग्वेज', 'भाषा', 'प्रसंस्करण'],
    language: 'hi',
    category: 'आर्टिफिशियल इंटेलिजेंस',
  },
  {
    id: 'eval-hi-15',
    query: 'राजस्थान के ग्रामीण अंचलों में जोहड़ और बावड़ी से पारंपरिक जल संचयन कैसे होता है?',
    expectedBookId: 'book-water-conservation',
    expectedKeywords: ['जोहड़', 'बावड़ी', 'जल संचयन', 'राजस्थान', 'पारंपरिक'],
    language: 'hi',
    category: 'जल प्रबंधन',
  },
  {
    id: 'eval-hi-16',
    query: 'महिला स्वयं सहायता समूह ग्रामीण अर्थव्यवस्था और सूक्ष्म वित्त में कैसे योगदान देते हैं?',
    expectedBookId: 'book-rural-economics',
    expectedKeywords: ['स्वयं सहायता समूह', 'महिला', 'ग्रामीण', 'अर्थव्यवस्था', 'सूक्ष्म वित्त'],
    language: 'hi',
    category: 'अर्थशास्त्र एवं समाज',
  },
  {
    id: 'eval-hi-17',
    query: 'भारतीय न्याय दर्शन में ज्ञान प्राप्ति के चार प्रमाण प्रत्यक्ष अनुमान उपमान शब्द क्या हैं?',
    expectedBookId: 'book-indian-philosophy',
    expectedKeywords: ['न्याय दर्शन', 'प्रमाण', 'प्रत्यक्ष', 'अनुमान', 'ज्ञान'],
    language: 'hi',
    category: 'दर्शनशास्त्र',
  },
  {
    id: 'eval-hi-18',
    query: 'वाराणसी की बनारसी साड़ियों में जरी और ब्रोकेड बुनाई की पारंपरिक कला क्या है?',
    expectedBookId: 'book-textile-heritage',
    expectedKeywords: ['वाराणसी', 'बनारसी', 'साड़ी', 'जरी', 'ब्रोकेड', 'बुनाई'],
    language: 'hi',
    category: 'सांस्कृतिक धरोहर',
  },
  {
    id: 'eval-hi-19',
    query: 'दक्षिण-पश्चिम भारतीय मानसून चक्र और वायुमंडलीय दबाव से वर्षा कैसे होती है?',
    expectedBookId: 'book-meteorology-climate',
    expectedKeywords: ['मानसून', 'दक्षिण-पश्चिम', 'वर्षा', 'मौसम', 'दबाव'],
    language: 'hi',
    category: 'मौसम विज्ञान',
  },
  {
    id: 'eval-hi-20',
    query: 'आधार और डिजिटल पब्लिक इंफ्रास्ट्रक्चर में नागरिक गोपनीयता और प्रमाणीकरण कैसे सुरक्षित है?',
    expectedBookId: 'book-digital-infrastructure',
    expectedKeywords: ['आधार', 'डिजिटल पब्लिक इंफ्रास्ट्रक्चर', 'गोपनीयता', 'प्रमाणीकरण', 'सुरक्षा'],
    language: 'hi',
    category: 'डिजिटल शासन',
  },
  {
    id: 'eval-hi-21',
    query: 'दिल्ली के प्राचीन लौह स्तंभ में जंग-रोधी धातु विज्ञान और मिश्र धातु का क्या रहस्य है?',
    expectedBookId: 'book-ancient-metallurgy',
    expectedKeywords: ['लौह स्तंभ', 'धातु विज्ञान', 'जंग-रोधी', 'मिश्र धातु', 'दिल्ली'],
    language: 'hi',
    category: 'धातु विज्ञान एवं इतिहास',
  },
  {
    id: 'eval-hi-22',
    query: 'यक्षगान लोक नाट्य परंपरा में वेशभूषा संगीत और अभिनय की क्या विशेषताएं हैं?',
    expectedBookId: 'book-folk-theatre',
    expectedKeywords: ['यक्षगान', 'लोक नाट्य', 'वेशभूषा', 'अभिनय', 'रंगमंच'],
    language: 'hi',
    category: 'लोक संस्कृति',
  },
  {
    id: 'eval-hi-23',
    query: 'थर्मल पावर प्लांटों से कार्बन उत्सर्जन कम करने के लिए कार्बन कैप्चर तकनीक कैसे उपयोगी है?',
    expectedBookId: 'book-carbon-mitigation',
    expectedKeywords: ['कार्बन कैप्चर', 'उत्सर्जन', 'पर्यावरण', 'प्रदूषण', 'थर्मल'],
    language: 'hi',
    category: 'पर्यावरण प्रौद्योगिकी',
  },
  {
    id: 'eval-hi-24',
    query: 'ग्रामीण प्राथमिक विद्यालयों में बहुभाषी डिजिटल कक्षाओं से साक्षरता दर कैसे बढ़ती है?',
    expectedBookId: 'book-education-reform',
    expectedKeywords: ['शिक्षा', 'साक्षरता', 'ग्रामीण', 'डिजिटल कक्षाएं', 'विद्यालय'],
    language: 'hi',
    category: 'शिक्षा सुधार',
  },
  {
    id: 'eval-hi-25',
    query: 'भारतीय पेटेंट अधिनियम की धारा 3(d) दवाओं के पेटेंट और जनस्वास्थ्य को कैसे संतुलित करती है?',
    expectedBookId: 'book-patent-jurisprudence',
    expectedKeywords: ['पेटेंट अधिनियम', 'धारा 3(d)', 'दवाएं', 'जनस्वास्थ्य', 'बौद्धिक संपदा'],
    language: 'hi',
    category: 'पेटेंट कानून',
  },
];

/**
 * Seed documents for the evaluation dataset
 */
export const SEED_BOOKS = [
  {
    bookId: 'book-vedic-astronomy',
    bookTitle: 'Vedic Astronomy: Celestial Harmonies',
    hindiTitle: 'वैदिक खगोलशास्त्र और ब्रह्मांडीय नियम',
    authorId: 'auth-01',
    authorName: 'Acharya V. Sharma',
    chapters: [
      {
        chapterId: 'ch-vedic-01',
        chapterNumber: 1,
        chapterTitle: 'Calculation of Planetary Orbits and Eclipses',
        content: `Vedic astronomy calculates planetary orbits and solar eclipses through detailed geometric and trigonometric cycles recorded in the Surya Siddhanta. The motions of the sun, moon, and planets are determined using epicycles (manda and shighra). Solar and lunar eclipses are computed with extraordinary precision by calculating the angular diameters of the lunar disc and Earth's shadow cone at the nodal intersections known as Rahu and Ketu. Ancient astronomers measured celestial coordinates and predicted exact timings for eclipse contacts.
वैदिक खगोलशास्त्र में सूर्य ग्रहण और चंद्र ग्रहण की गणना सूर्य सिद्धांत के सटीक त्रिकोणमितीय सूत्रों द्वारा की जाती है। सूर्य और चंद्रमा के गतियों का विश्लेषण करते हुए राहु और केतु नामक पात बिंदुओं पर ग्रहण की अवधि और स्पर्श काल का सटीक पूर्वानुमान किया जाता था। ग्रहीय कक्षाओं का परिभ्रमण काल और उनकी कोणीय स्थिति प्राचीन पंचांगों में विस्तृत रूप से दर्ज है।`
      }
    ]
  },
  {
    bookId: 'book-ayurvedic-medicine',
    bookTitle: 'Principles of Charaka Samhita & Healing',
    hindiTitle: 'चरक संहिता के आधारभूत सिद्धांत',
    authorId: 'auth-02',
    authorName: 'Dr. Priya Namboodiri',
    chapters: [
      {
        chapterId: 'ch-ayur-01',
        chapterNumber: 1,
        chapterTitle: 'Tridosha Diagnostics: Vata, Pitta, and Kapha',
        content: `The Charaka Samhita establishes that health is maintained through the equilibrium of the three biological humors: Vata, Pitta, and Kapha (the Tridosha). Vata governs kinetic energy, nervous impulses, and respiration. Pitta oversees digestion, thermal regulation, and metabolic conversion. Kapha provides structural lubrication, anabolism, and cellular integrity. Disease arises from doshic vitiation caused by diet, seasonal shifts, or lifestyle stresses. Diagnostic methodology includes eightfold examination (ashtavidha pariksha) assessing pulse, tongue, eyes, and skin.
चरक संहिता में स्वास्थ्य की परिभाषा वात, पित्त और कफ (त्रिदोष) के सम्यक संतुलन पर आधारित है। वात गति और श्वसन को नियंत्रित करता है, पित्त पाचन और चयापचय को संचालित करता है, जबकि कफ शरीर को शक्ति और स्निग्धता प्रदान करता है। त्रिदोष के असंतुलन से व्याधियों की उत्पत्ति होती है। रोग के निदान के लिए अष्टविध परीक्षा पद्धति अपनाई जाती है जिसमें नाड़ी, जिह्वा, नेत्र और त्वचा की परीक्षा प्रमुख है।`
      }
    ]
  },
  {
    bookId: 'book-constitutional-law',
    bookTitle: 'Indian Constitutional Jurisprudence',
    hindiTitle: 'भारतीय संवैधानिक विधि एवं मौलिक अधिकार',
    authorId: 'auth-03',
    authorName: 'Justice H. R. Dave',
    chapters: [
      {
        chapterId: 'ch-const-01',
        chapterNumber: 1,
        chapterTitle: 'Article 21: The Right to Life and Personal Liberty',
        content: `Article 21 of the Indian Constitution proclaims that no person shall be deprived of his life or personal liberty except according to procedure established by law. Through landmark judgments including Maneka Gandhi vs Union of India, the Supreme Court transformed this provision into a living fountainhead of human rights. It encompasses the right to clean environment, livelihood, medical care, privacy, and human dignity. Fair, just, and reasonable procedure is mandatory before any state action impacting liberty.
भारतीय संविधान का अनुच्छेद 21 प्रत्येक व्यक्ति को विधि द्वारा स्थापित प्रक्रिया के अतिरिक्त उसके प्राण और दैहिक स्वतंत्रता से वंचित न किए जाने की गारंटी देता है। मेनका गांधी बनाम भारत संघ मामले के बाद सर्वोच्च न्यायालय ने अनुच्छेद 21 के दायरे का व्यापक विस्तार किया, जिसमें निजता का अधिकार, स्वच्छ पर्यावरण का अधिकार, आजीविका और मानवीय गरिमा के साथ जीने का अधिकार शामिल हैं। राज्य का कोई भी नियम निष्पक्ष और न्यायसंगत होना अनिवार्य है।`
      }
    ]
  },
  {
    bookId: 'book-mughal-architecture',
    bookTitle: 'Mughal Architecture: Geometry & Aesthetics',
    hindiTitle: 'मुगल स्थापत्य कला: ज्यामिति एवं सौंदर्य',
    authorId: 'auth-04',
    authorName: 'Prof. K. A. Nizami',
    chapters: [
      {
        chapterId: 'ch-mugh-01',
        chapterNumber: 1,
        chapterTitle: 'Dome Construction and Red Sandstone at Fatehpur Sikri',
        content: `The imperial architecture of Fatehpur Sikri built under Emperor Akbar represents a synthesis of Persian geometry and indigenous Rajput and Gujarati craftsmanship. Built primarily from locally quarried red sandstone, the complex features innovative trabeated beam structures combined with arcuate pointed arches and double-dome masonry. The Buland Darwaza and Jama Masjid demonstrate mastery of acoustic resonance, symmetry, and carved red sandstone screens (jali) providing natural cooling.
फतेहपुर सीकरी के महलों और स्मारकों में मुगल स्थापत्य कला की अनूठी विशेषताएं प्रकट होती हैं। सम्राट अकबर द्वारा निर्मित इस नगर में लाल बलुआ पत्थर का भव्य प्रयोग किया गया है। यहां फारसी ज्यामिति तथा भारतीय राजपूत एवं गुजराती शिल्प परंपरा का अद्भुत संगम दिखाई देता है। बुलंद दरवाजा और जामा मस्जिद के विशाल गुंबदों में ध्वनि अनुनाद, सटीक समरूपता और जालीदार झरोखों का निर्माण स्थापत्य का उत्कृष्ट उदाहरण है।`
      }
    ]
  },
  {
    bookId: 'book-agri-technology',
    bookTitle: 'Modern Agricultural Engineering in India',
    hindiTitle: 'आधुनिक कृषि अभियांत्रिकी एवं जल तकनीक',
    authorId: 'auth-05',
    authorName: 'Dr. M. S. Swaminathan Jr.',
    chapters: [
      {
        chapterId: 'ch-agri-01',
        chapterNumber: 1,
        chapterTitle: 'Precision Drip Irrigation and Water Use Efficiency',
        content: `Precision drip irrigation systems in arid agricultural regions deliver water directly to the plant root zones through micro-emitters. This eliminates surface runoff and evaporative water losses, increasing water use efficiency by up to 70 percent compared to conventional flood irrigation. Combined with fertigation (delivering dissolved fertilizers via irrigation lines), farmers optimize nutrient uptake while preventing soil salinization and conserving groundwater reserves.
सूखे और कम वर्षा वाले कृषि क्षेत्रों में ड्रिप सिंचाई तकनीक जल संचयन और फसल उत्पादकता बढ़ाने में क्रांतिकारी सिद्ध हुई है। ड्रिप प्रणाली में पानी सीधे पौधों की जड़ों में बूंद-बूंद करके पहुंचाया जाता है, जिससे 60 से 70 प्रतिशत जल की बचत होती है और वाष्पीकरण रुकता है। इसके साथ फर्टिगेशन तकनीक का प्रयोग करने से उर्वरकों का सदुपयोग होता है और भूमि की उर्वरता बनी रहती है।`
      }
    ]
  },
  {
    bookId: 'book-himalayan-ecology',
    bookTitle: 'Eastern Himalayan Biodiversity & Hotspots',
    hindiTitle: 'पूर्वी हिमालय की पारिस्थितिकी और जैव विविधता',
    authorId: 'auth-06',
    authorName: 'Dr. Sunita Chettri',
    chapters: [
      {
        chapterId: 'ch-him-01',
        chapterNumber: 1,
        chapterTitle: 'Endemic Flora, Fauna, and Montane Ecosystems',
        content: `The Eastern Himalayan biodiversity hotspot spans high-altitude montane forests, alpine meadows, and subtropical valleys. It hosts iconic endemic species such as the red panda (Ailurus fulgens), snow leopard, clouded leopard, and the Himalayan musk deer. Over four thousand vascular plant species flourish here, including rare medicinal rhododendrons and wild orchids. Fragile glacial ecosystems are under increasing stress from anthropogenic warming and habitat fragmentation.
पूर्वी हिमालय का क्षेत्र विश्व के प्रमुख जैव विविधता हॉटस्पॉट में गिना जाता है। यहां सब-ट्रॉपिकल वनों से लेकर बर्फीले अल्पाइन घास के मैदानों तक विविध प्रकार के जीव पाए जाते हैं। लाल पांडा (रेड पांडा), हिम तेंदुआ, कस्तूरी मृग और दुर्लभ रोडोडेंड्रॉन प्रजातियां यहां के पारिस्थितिकी तंत्र की पहचान हैं। वनों की कटाई और जलवायु परिवर्तन के कारण इस संवेदनशील पर्वतीय क्षेत्र के संरक्षण की भारी आवश्यकता है।`
      }
    ]
  },
  {
    bookId: 'book-renewable-energy',
    bookTitle: 'India Renewable Energy Transition',
    hindiTitle: 'भारत का नवीकरणीय ऊर्जा संक्रमण',
    authorId: 'auth-07',
    authorName: 'Er. R. K. Singh',
    chapters: [
      {
        chapterId: 'ch-ren-01',
        chapterNumber: 1,
        chapterTitle: 'National Solar Mission and Grid Integration',
        content: `India National Solar Mission has driven exponential capacity addition across ultra-mega solar parks such as Bhadla and Pavagada. Through aggressive competitive tariff bidding, solar levelized cost of electricity achieved grid parity with thermal power. Policy frameworks support rooftop solar installations, battery energy storage systems (BESS), and green energy corridors to accommodate high variable renewable energy penetration into the national electricity grid.
भारत के राष्ट्रीय सौर मिशन ने देश में हरित ऊर्जा क्रांति को तीव्र गति दी है। भादला और पावागड़ा जैसे विशाल सोलर पार्कों की स्थापना से सौर ऊर्जा उत्पादन लागत में ऐतिहासिक गिरावट आई है और यह पारंपरिक कोयला बिजली के मुकाबले अधिक किफायती हो गई है। रूफटॉप सोलर, बैटरी स्टोरेज और राष्ट्रीय ग्रिड आधुनिकीकरण के माध्यम से स्वच्छ ऊर्जा वितरण को सुदृढ़ किया जा रहा है।`
      }
    ]
  },
  {
    bookId: 'book-fintech-systems',
    bookTitle: 'Architecting Digital Payments & UPI',
    hindiTitle: 'यूपीआई और डिजिटल भुगतान प्रणालियां',
    authorId: 'auth-08',
    authorName: 'N. Murthy & A. Sharma',
    chapters: [
      {
        chapterId: 'ch-fin-01',
        chapterNumber: 1,
        chapterTitle: 'UPI Protocol, 2-Factor Cryptography and NPCI Switching',
        content: `The Unified Payments Interface (UPI) developed by the National Payments Corporation of India (NPCI) operates as an open-protocol real-time payment switch. Using virtual payment addresses (VPA), customers initiate push and pull payments directly between bank accounts without exposing account numbers. Security relies on 2-factor authentication combining device binding (SIM fingerprinting) with a secure MPIN hashed via HSM-grade cryptographic infrastructure.
भारतीय राष्ट्रीय भुगतान निगम (एनपीसीआई) द्वारा विकसित यूनिफाइड पेमेंट्स इंटरफेस (यूपीआई) रियल-टाइम डिजिटल भुगतान प्रणाली है। वर्चुअल पेमेंट एड्रेस (वीपीआई) के माध्यम से बिना बैंक खाता संख्या साझा किए सीधे धन का अंतरण किया जाता है। यूपीआई की सुरक्षा दो-चरणीय प्रमाणीकरण (डिवाइस बाइंडिंग और सुरक्षित एमपिन) पर आधारित है, जो सुरक्षित क्रिप्टोग्राफिक एनक्रिप्शन द्वारा संचालित होती है।`
      }
    ]
  },
  {
    bookId: 'book-sanskrit-linguistics',
    bookTitle: 'Panini Ashtadhyayi: Computational Grammar',
    hindiTitle: 'पाणिनि अष्टाध्यायी और भाषा विज्ञान',
    authorId: 'auth-09',
    authorName: 'Dr. Shrinivas Shastri',
    chapters: [
      {
        chapterId: 'ch-pan-01',
        chapterNumber: 1,
        chapterTitle: 'Sutras, Phonetics, and Generative Morphological Rules',
        content: `Maharshi Panini Ashtadhyayi composed circa 500 BCE is widely recognized as the earliest formal generative grammar in history. Using four thousand algorithmic aphorisms (sutras) organized into eight chapters, Panini devised an auxiliary meta-language (anubandhas and it-markers) that derives Sanskrit nominal and verbal inflections from root dhatus. The Shiva Sutras classify phonemes into phonetic sets enabling elegant context-sensitive rewrite rules analogous to modern compiler linguistics.
महर्षि पाणिनि की अष्टाध्यायी लगभग 500 ईसा पूर्व रचित विश्व का प्रथम औपचारिक व्याकरण माना जाता है। आठ अध्यायों में विभाजित लगभग चार हजार सूत्रों के माध्यम से पाणिनि ने संस्कृत शब्दों और धातुओं से रूप निष्पत्ति की सटीक वैज्ञानिक विधि प्रस्तुत की। शिव सूत्रों में ध्वनियों का वैज्ञानिक वर्गीकरण किया गया है, जो आधुनिक कंप्यूटर विज्ञान और कम्प्यूटेशनल भाषाविज्ञान में कंपाइलर डिजाइन के नियमों के समरूप है।`
      }
    ]
  },
  {
    bookId: 'book-classical-dance',
    bookTitle: 'Bharatanatyam: Aesthetics of Abhinaya',
    hindiTitle: 'भरतनाट्यम: अभिनय एवं रस सिद्धांत',
    authorId: 'auth-10',
    authorName: 'Yamini Krishnamurthy Academy',
    chapters: [
      {
        chapterId: 'ch-danc-01',
        chapterNumber: 1,
        chapterTitle: 'Hasta Mudras, Bhava, and the Natyashastra Tradition',
        content: `Bharatanatyam roots its theatrical choreography in Bharata Muni Natyashastra and Nandikeshvara Abhinaya Darpana. The dancer utilizes three foundational components: Nritta (pure rhythmic movement), Nritya (interpretive expression), and Natya (dramatic storytelling). Twenty-eight single-hand gestures (Asamyuta Hastas) and twenty-four combined gestures (Samyuta Hastas) communicate layered narrative meanings, while the nine rasas (Navarasa) invoke corresponding emotional states in the audience.
भरतनाट्यम भारतीय शास्त्रीय नृत्य की प्राचीनतम विधाओं में से एक है, जिसकी जड़ें भरत मुनि के नाट्यशास्त्र और अभिनय दर्पण में हैं। इसमें नृत्त (शुद्ध लयबद्ध ताल), नृत्य (भावात्मक अभिव्यक्ति) और नाट्य (कथात्मक प्रस्तुति) का समन्वय होता है। 28 असंयुक्त हस्त मुद्राएं और 24 संयुक्त हस्त मुद्राएं नर्तक को गहन भाव संप्रेषण में सक्षम बनाती हैं। नवरस (शृंगार, वीर, करुण आदि) के माध्यम से दर्शक में रसानुभूति उत्पन्न की जाती है।`
      }
    ]
  },
  {
    bookId: 'book-indus-civilization',
    bookTitle: 'Seals of the Indus Valley Civilization',
    hindiTitle: 'सिंधु घाटी सभ्यता की मुहरें एवं व्यापार',
    authorId: 'auth-11',
    authorName: 'Dr. D. K. Chakrabarti',
    chapters: [
      {
        chapterId: 'ch-ind-01',
        chapterNumber: 1,
        chapterTitle: 'Steatite Seals, Script, and Maritime Trade Routes',
        content: `Carved square steatite seals recovered from Harappa, Mohenjo-daro, and Lothal were used as identification stamps in domestic and international maritime commerce. Bearing incised pictographic scripts alongside motifs of the unicorn, zebu bull, elephant, and pashupati figures, these seals have been discovered in Mesopotamian archaeological strata (Ur and Kish), confirming robust Bronze Age trade in carnelian beads, copper, lapis lazuli, and textiles.
हड़प्पा, मोहनजोदड़ो और लोथल से प्राप्त सेलखड़ी (स्टीएटाइट) की चौकोर मुहरें सिंधु घाटी सभ्यता के उन्नत व्यापार की गवाही देती हैं। इन मुहरों पर एक सींग वाले काल्पनिक जीव, बैल, हाथी और पशुपति की आकृतियों के साथ चित्रात्मक लिपि अंकित है। मेसोपोटामिया के उर और किश नगरों में हड़प्पाई मुहरों का पाया जाना यह सिद्ध करता है कि 2500 ईसा पूर्व भारत का पश्चिमी एशिया के साथ समुद्री व्यापार अत्यंत सुदृढ़ था।`
      }
    ]
  },
  {
    bookId: 'book-space-missions',
    bookTitle: 'Chandrayaan & India Outer Space Program',
    hindiTitle: 'इसरो का चंद्रयान और अंतरिक्ष अन्वेषण',
    authorId: 'auth-12',
    authorName: 'Dr. K. Sivan & ISRO Team',
    chapters: [
      {
        chapterId: 'ch-spc-01',
        chapterNumber: 1,
        chapterTitle: 'Lunar South Pole Soft Landing and Rover Deployment',
        content: `The Indian Space Research Organisation (ISRO) achieved historical success with the Chandrayaan mission by executing a flawless autonomous soft landing near the challenging terrain of the lunar south pole. The Vikram lander used throttleable bipropellant liquid thrusters and hazard detection and avoidance cameras during the powered descent phase. Following touchdown, the Pragyan rover rolled out to perform in-situ elemental spectroscopy, confirming the presence of sulphur and lunar soil minerals.
भारतीय अंतरिक्ष अनुसंधान संगठन (इसरो) ने चंद्रयान मिशन के तहत चंद्रमा के दक्षिणी ध्रुव पर ऐतिहासिक सॉफ्ट लैंडिंग दर्ज की। विक्रम लैंडर ने पावर्ड डिसेंट चरण में खतरों की पहचान करने वाले कैमरों और थ्रॉटलेबल लिक्विड इंजनों की सहायता से नियंत्रित अवतरण किया। सफल लैंडिंग के उपरांत प्रज्ञान रोवर ने चंद्रमा की सतह पर भ्रमण करते हुए मिट्टी के नमूनों में सल्फर और अन्य खनिजों की उपस्थिति की पुष्टि की।`
      }
    ]
  },
  {
    bookId: 'book-vedic-mathematics',
    bookTitle: 'Sutras of Vedic Mathematics',
    hindiTitle: 'वैदिक गणित: तीव्र गणना के 16 सूत्र',
    authorId: 'auth-13',
    authorName: 'Swami Bharati Krishna Tirtha',
    chapters: [
      {
        chapterId: 'ch-math-01',
        chapterNumber: 1,
        chapterTitle: 'Mental Calculation with Ekadhikena and Urdhva Tiryagbhyam',
        content: `Vedic Mathematics comprises sixteen fundamental sutras and thirteen sub-sutras reconstructed from intuitive Vedic principles. Sutras such as Ekadhikena Purvena (By one more than the previous one) and Nikhilam Navatashcaramam Dashatah (All from 9 and last from 10) transform complex long divisions and squaring into single-line mental calculations. The Urdhva Tiryagbhyam (Vertically and crosswise) algorithm provides a universal multiplication framework applied today in high-speed digital signal processing VLSI multipliers.
वैदिक गणित में 16 मुख्य सूत्र और 13 उपसूत्र हैं, जिनके माध्यम से जटिल गणितीय गणनाओं को मौखिक और अत्यंत तीव्र गति से हल किया जा सकता है। एकाधिकेन पूर्वेण, निखिलं नवतश्चरमं दशतः और ऊर्ध्वतिर्यग्भ्याम् जैसे सूत्र बड़ी संख्याओं के गुणनफल, वर्गमूल और भाग को सरल बना देते हैं। ऊर्ध्वतिर्यग्भ्याम् सूत्र का प्रयोग आज डिजिटल इलेक्ट्रॉनिक्स और आधुनिक कंप्यूटर प्रोसेसरों में तीव्र मल्टीप्लायर सर्किट डिजाइन करने में किया जाता है।`
      }
    ]
  },
  {
    bookId: 'book-indic-nlp',
    bookTitle: 'Computational Linguistics for Indic Languages',
    hindiTitle: 'भारतीय भाषाओं के लिए नेचुरल लैंग्वेज प्रोसेसिंग',
    authorId: 'auth-14',
    authorName: 'Dr. Pushpak Bhattacharyya',
    chapters: [
      {
        chapterId: 'ch-nlp-01',
        chapterNumber: 1,
        chapterTitle: 'Morphosyntactic Tokenization and Devanagari Script Pipelines',
        content: `Natural language processing pipelines for Indic languages face unique computational challenges due to agglutinative morphology and rich inflectional systems. In Devanagari script tokenization, consonant clusters merge with virama to create conjuncts (samyuktaksharas), requiring tokenizers to distinguish between phonetic syllables, dandas (।), and word boundaries. Contextual embedding models such as BGE-M3 and IndicBERT capture subtle syntactic agreements across Hindi gender, number, and case markers.
भारतीय भाषाओं में नेचुरल लैंग्वेज प्रोसेसिंग (एनएलपी) के लिए देवनागरी लिपि का टोकनाइजेशन अत्यंत महत्वपूर्ण है। हिंदी जैसी समृद्ध भाषाओं में संयुक्त व्यंजन, हलंत (विराम) और मात्राओं के विशेष नियम होते हैं। आधुनिक टोकनाइजर्स को पूर्ण विराम (।) और अक्षरों के विभाजन को सावधानी से संभालना होता है। बीजीई-एम3 (BGE-M3) और इंडिक-बार्ट जैसे उन्नत मॉडल हिंदी व्याकरण के लिंग, वचन और कारक संबंधी संबंधों को सटीक रूप से समझने में सक्षम हैं।`
      }
    ]
  },
  {
    bookId: 'book-water-conservation',
    bookTitle: 'Traditional Water Systems in Rajasthan',
    hindiTitle: 'राजस्थान में जल प्रबंधन और पारंपरिक जोहड़',
    authorId: 'auth-15',
    authorName: 'Rajendra Singh (Waterman of India)',
    chapters: [
      {
        chapterId: 'ch-wat-01',
        chapterNumber: 1,
        chapterTitle: 'Johads, Baolis, and Community Rainwater Harvesting',
        content: `In the arid districts of Rajasthan, traditional community-built earthen check dams called Johads capture monsoon runoff to recharge subterranean aquifers. Stepwells (baolis and step-ponds) served as communal cooling centers and reliable drinking reservoirs during scorching summers. Reviving thousands of derelict johads across the Alwar district revived dormant rivers such as Arvari, raising the groundwater table and restoring village farming economies.
राजस्थान के थार और मरुस्थलीय इलाकों में जोहड़ और बावड़ियों की सदियों पुरानी परंपरा ने भीषण सूखे में भी जीवन को संभाला है। जोहड़ मिट्टी के छोटे चेकडैम होते हैं, जो मानसूनी वर्षा के पानी को रोककर भूजल स्तर को रिचार्ज करते हैं। अलवर जिले में तरुण भारत संघ द्वारा हजारों जोहड़ों के पुनरुद्धार से अरवरी जैसी सूखी नदियां पुनर्जीवित हो गईं और किसानों के कुओं में पानी लौट आया।`
      }
    ]
  },
  {
    bookId: 'book-rural-economics',
    bookTitle: 'Microfinance & Women Self-Help Groups',
    hindiTitle: 'महिला स्वयं सहायता समूह और ग्रामीण अर्थशास्त्र',
    authorId: 'auth-16',
    authorName: 'Dr. Ela Bhatt & SEWA Collective',
    chapters: [
      {
        chapterId: 'ch-rur-01',
        chapterNumber: 1,
        chapterTitle: 'Community Micro-Credit, Thrift Societies, and Livelihoods',
        content: `Women self-help groups (SHGs) under the National Rural Livelihoods Mission (NRLM) have revolutionized grassroots microfinance across rural India. By pooling modest weekly savings into common bank accounts, members access low-interest internal credit for healthcare, education, and micro-enterprises like dairy farming, weaving, and organic cultivation. Repayment rates routinely exceed 95 percent, significantly displacing exploitative informal moneylenders and fostering financial self-reliance.
राष्ट्रीय ग्रामीण आजीविका मिशन के अंतर्गत महिला स्वयं सहायता समूहों (SHG) ने भारत के ग्रामीण क्षेत्रों में आर्थिक स्वावलंबन का नया अध्याय लिखा है। 10 से 15 महिलाएं मिलकर साप्ताहिक बचत करती हैं और आवश्यकता पड़ने पर कम ब्याज पर ऋण लेकर सिलाई, डेयरी, कृषि और छोटे व्यवसाय शुरू करती हैं। इन समूहों में ऋण वापसी की दर 95 प्रतिशत से अधिक रहती है, जिससे महाजनों के शोषण से मुक्ति मिली है और महिलाओं का सामाजिक स्तर ऊंचा हुआ है।`
      }
    ]
  },
  {
    bookId: 'book-indian-philosophy',
    bookTitle: 'Epistemology of Nyaya & Vedanta Schools',
    hindiTitle: 'भारतीय दर्शन: न्याय और वेदांत परंपरा',
    authorId: 'auth-17',
    authorName: 'Prof. Bimal Krishna Matilal',
    chapters: [
      {
        chapterId: 'ch-phil-01',
        chapterNumber: 1,
        chapterTitle: 'The Four Pramanas: Pratyaksha, Anumana, Upamana, and Shabda',
        content: `The classical Nyaya school founded by Sage Gautama establishes rigorous logic and epistemology through four valid means of knowledge (pramanas): Pratyaksha (sensory perception), Anumana (logical inference with five-step syllogism), Upamana (analogy and comparison), and Shabda (reliable verbal testimony). Defending realist ontology, Nyaya scholars debated Buddhist nominalists and Advaita Vedanta idealists, laying foundations for Indian debate traditions (vada) and formal reasoning.
महर्षि गौतम द्वारा प्रवर्तित न्याय दर्शन भारतीय तर्कशास्त्र और ज्ञानमीमांसा का आधारस्तंभ है। न्याय परंपरा में यथार्थ ज्ञान की प्राप्ति के लिए चार प्रमाण स्वीकार किए गए हैं: प्रत्यक्ष (इंद्रियों द्वारा अनुभव), अनुमान (तार्किक निष्कर्ष), उपमान (सादृश्य से तुलना) और शब्द (विश्वस्त विद्वानों के वचन)। न्याय शास्त्र ने पांच अवयवों वाले अनुमान वाक्य के माध्यम से तर्क वितर्क (वाद) की ऐसी सुदृढ़ पद्धति दी, जिसने भारतीय दार्शनिक बहसों को दिशा दी।`
      }
    ]
  },
  {
    bookId: 'book-textile-heritage',
    bookTitle: 'Varanasi Weavers: Heritage of Banarasi Silk',
    hindiTitle: 'बनारसी रेशम और बुनकरों की सांस्कृतिक धरोहर',
    authorId: 'auth-18',
    authorName: 'Padma Shri Dr. Rajani Kant',
    chapters: [
      {
        chapterId: 'ch-tex-01',
        chapterNumber: 1,
        chapterTitle: 'Brocade, Zari Craft, and Jacquard Pit Loom Techniques',
        content: `Banarasi sarees woven in the holy city of Varanasi are globally renowned for their opulent gold and silver zari metallic embroidery and fine mulberry silk. Master weavers (karigars) work pit looms using Jacquard naksha cards to construct intricate Persian-inspired motifs including ambi (paisley), floral jaal, bel, and shikargah hunting scenes. Awarded Geographical Indication (GI) status, Banarasi weaving sustains over two hundred thousand artisan families.
वाराणसी के बुनकरों द्वारा तैयार की जाने वाली बनारसी साड़ियां अपनी सुनहरी और रूपहली जरी तथा शुद्ध मलबरी रेशम के लिए पूरे विश्व में प्रसिद्ध हैं। पारंपरिक हथकरघे और जैकार्ड तकनीक पर कारीगर महीन नक्काशी से आम (अम्बी), फूल-बेल और शिकारगाह जैसे पारंपरिक डिजाइनों को कपड़े में बुनते हैं। बनारसी साड़ी को जीआई (भौगोलिक संकेतक) टैग प्राप्त है और यह सदियों पुरानी सांस्कृतिक बुनाई विरासत का प्रतीक है।`
      }
    ]
  },
  {
    bookId: 'book-meteorology-climate',
    bookTitle: 'The Indian Monsoon: Dynamics & Forecasting',
    hindiTitle: 'भारतीय मानसून का मौसम विज्ञान और पूर्वानुमान',
    authorId: 'auth-19',
    authorName: 'Dr. M. Rajeevan (MoES)',
    chapters: [
      {
        chapterId: 'ch-met-01',
        chapterNumber: 1,
        chapterTitle: 'Southwest Monsoon Shifts, Somali Jet, and ITCZ Migration',
        content: `The Indian southwest monsoon delivers over 75 percent of the subcontinent annual precipitation between June and September. It is driven by differential thermal heating between the high-altitude Tibetan Plateau and the tropical Indian Ocean, prompting northward migration of the Inter-Tropical Convergence Zone (ITCZ). Strong cross-equatorial low-level winds known as the Findlater/Somali Jet transport vast moisture fluxes, splitting into Arabian Sea and Bay of Bengal branches.
भारतीय दक्षिण-पश्चिम मानसून देश की कृषि और अर्थव्यवस्था की जीवनरेखा है, जो जून से सितंबर के दौरान 75 प्रतिशत से अधिक वर्षा प्रदान करता है। तिब्बत के पठार के अत्यधिक गर्म होने और हिंद महासागर के तापमान अंतर से इंटर-ट्रॉपिकल कन्वर्जेंस जोन (ITCZ) उत्तर की ओर खिसकता है। सोमाली जेट हवाएं समुद्र से भारी नमी लेकर आती हैं, जो अरब सागर और बंगाल की खाड़ी की दो शाखाओं में विभाजित होकर पूरे उपमहाद्वीप में बारिश करती हैं।`
      }
    ]
  },
  {
    bookId: 'book-digital-infrastructure',
    bookTitle: 'India Digital Public Infrastructure & Aadhaar',
    hindiTitle: 'डिजिटल पब्लिक इंफ्रास्ट्रक्चर और आधार प्रणाली',
    authorId: 'auth-20',
    authorName: 'Nandan Nilekani & Viral Shah',
    chapters: [
      {
        chapterId: 'ch-dpi-01',
        chapterNumber: 1,
        chapterTitle: 'Identity Verification, Biometrics, and Open APIs in India Stack',
        content: `India Digital Public Infrastructure (DPI), widely known as India Stack, consists of three unified architectural layers: identity (Aadhaar biometric authentication), payments (Unified Payments Interface), and data governance (Account Aggregator framework). Aadhaar offers instant electronic KYC verification through open APIs while safeguarding privacy with virtual IDs (VIDs) and cryptographic biometric locks, enabling direct benefit transfers (DBT) without leakages.
भारत का डिजिटल पब्लिक इंफ्रास्ट्रक्चर (इंडिया स्टैक) विश्व स्तर पर तकनीक का एक अनुकरणीय मॉडल है। इसमें तीन मुख्य स्तर शामिल हैं: पहचान स्तर (आधार बायोमेट्रिक प्रमाणीकरण), भुगतान स्तर (यूपीआई) और डेटा गवर्नेंस स्तर (अकाउंट एग्रीगेटर)। आधार खुली एपीआई (API) के माध्यम से त्वरित ई-केवाईसी की सुविधा देता है, जिसमें वर्चुअल आईडी और बायोमेट्रिक लॉक के जरिए नागरिकों की निजता सुरक्षित रखी जाती है और सरकारी सब्सिडी सीधे बैंक खातों में पहुंचती है।`
      }
    ]
  },
  {
    bookId: 'book-ancient-metallurgy',
    bookTitle: 'Ancient Indian Metallurgy: The Iron Pillar',
    hindiTitle: 'प्राचीन भारतीय धातु विज्ञान और दिल्ली का लौह स्तंभ',
    authorId: 'auth-21',
    authorName: 'Prof. R. Balasubramaniam (IIT Kanpur)',
    chapters: [
      {
        chapterId: 'ch-met-02',
        chapterNumber: 1,
        chapterTitle: 'Misawite Layer, High Phosphorus Slag, and Corrosion Resistance',
        content: `The 1,600-year-old Iron Pillar of Delhi erected during the Gupta dynasty has withstood tropical weathering without rusting. Advanced metallurgical investigations revealed that ancient blacksmiths used forge welding on high-phosphorus wrought iron without modern lime fluxing. The high phosphorus content catalysed the formation of an ultra-thin, adhesive, protective passive film composed of amorphous iron hydrogen phosphate hydrate (misawite), which shields the metal from oxygen and water.
दिल्ली के महरौली में स्थित लगभग 1600 वर्ष पुराना लौह स्तंभ गुप्त काल के धातु विज्ञान का एक अविश्वसनीय चमत्कार है। यह स्तंभ सदियों से खुले आसमान के नीचे बिना जंग लगे खड़ा है। आईआईटी कानपुर के वैज्ञानिकों के शोध से पता चला कि प्राचीन कारीगरों ने उच्च फास्फोरस युक्त लोहे को पीटकर वेल्डिंग की थी। फास्फोरस के कारण लोहे की सतह पर एक सुरक्षात्मक पतली परत बन जाती है, जो धातु को ऑक्सीजन और नमी के संपर्क में आने से रोकती है।`
      }
    ]
  },
  {
    bookId: 'book-folk-theatre',
    bookTitle: 'Yakshagana: Coastal Theatre Traditions',
    hindiTitle: 'यक्षगान: तटीय कर्नाटक की लोक रंगमंच परंपरा',
    authorId: 'auth-22',
    authorName: 'K. S. Karanth Research Center',
    chapters: [
      {
        chapterId: 'ch-yak-01',
        chapterNumber: 1,
        chapterTitle: 'Tala-Maddale, Elaborate Costumes, and Epic Narratives',
        content: `Yakshagana is a traditional theatrical art form originating along the coastal and Malenadu regions of Karnataka. Melding dance, music, extemporaneous dialogue, and elaborate costumes, performances reenact episodes from the Mahabharata, Ramayana, and Bhagavata Purana. The lead singer (Bhagavatha) directs the stage rhythm playing the cymbals, accompanied by the chande and maddale percussion drums, while actors in towering headdresses (mudi) perform athletic pirouettes.
यक्षगान कर्नाटक के तटीय क्षेत्रों की एक अत्यंत जीवंत और भव्य लोक नाट्य परंपरा है। इसमें संगीत, नृत्य, तात्कालिक संवाद और चमकीली वेशभूषा का अनूठा मेल होता है। कलाकार महाभारत और रामायण के प्रसंगों को मंच पर जीवंत करते हैं। मुख्य गायक (भागवत) झांझ और मद्दाले ढोलक की थाप पर पूरी प्रस्तुति का संचालन करता है, जबकि विशाल मुकुट पहने कलाकार अपनी तीव्र नृत्य मुद्राओं और भावपूर्ण अभिनय से दर्शकों को मंत्रमुग्ध कर देते हैं।`
      }
    ]
  },
  {
    bookId: 'book-carbon-mitigation',
    bookTitle: 'Carbon Capture & Thermal Emission Mitigation',
    hindiTitle: 'कार्बन कैप्चर तकनीक और थर्मल उत्सर्जन नियंत्रण',
    authorId: 'auth-23',
    authorName: 'Dr. Arvind P. & Energy Taskforce',
    chapters: [
      {
        chapterId: 'ch-car-01',
        chapterNumber: 1,
        chapterTitle: 'Post-Combustion Amine Scrubbing and Mineral Carbonation',
        content: `Carbon capture, utilization, and storage (CCUS) technologies capture carbon dioxide emissions from flue gases at coal-fired thermal power stations. Post-combustion chemical absorption utilizing liquid amine scrubbers (such as monoethanolamine) strips CO2 with over 90 percent separation efficiency. Captured carbon is either permanently mineralized into calcium carbonate aggregates for building construction or injected into deep geological saline aquifers for long-term sequestration.
थर्मल पावर स्टेशनों और भारी उद्योगों से निकलने वाले धुएं से कार्बन डाइऑक्साइड को अलग करने के लिए कार्बन कैप्चर (CCUS) तकनीक अत्यधिक प्रभावी है। पोस्ट-कम्बशन विधि में तरल एमाइन सॉल्वेंट का उपयोग करके 90 प्रतिशत तक CO2 को अवशोषित किया जाता है। पकड़ी गई कार्बन डाइऑक्साइड को निर्माण सामग्री में परिवर्तित करके अथवा गहरे भूमिगत खारे जलभृतों में सुरक्षित रूप से इंजेक्ट करके वायुमंडल को प्रदूषण मुक्त रखा जा सकता है।`
      }
    ]
  },
  {
    bookId: 'book-education-reform',
    bookTitle: 'Digital Classrooms & Rural Education Reform',
    hindiTitle: 'डिजिटल कक्षाएं और ग्रामीण प्राथमिक शिक्षा सुधार',
    authorId: 'auth-24',
    authorName: 'Pratham Research Institute',
    chapters: [
      {
        chapterId: 'ch-edu-01',
        chapterNumber: 1,
        chapterTitle: 'Multilingual EdTech Tools and Primary Literacy Gains',
        content: `Integrating interactive multilingual edtech tablets and gamified learning tools in rural primary schools accelerates foundational literacy and numeracy. Children learn phonics and arithmetic at their own pace in their mother tongue before transitioning to standard languages. Independent impact assessments demonstrate that targeted digital pedagogical interventions increase reading proficiency and student attendance while bridging the urban-rural educational divide.
ग्रामीण प्राथमिक विद्यालयों में बहुभाषी डिजिटल कक्षाओं और टेबलेट आधारित शिक्षण ने बच्चों में साक्षरता के स्तर को उल्लेखनीय रूप से सुधारा है। बच्चे अपनी मातृभाषा में खेल-खेल में वर्णमाला, शब्द और बुनियादी अंकगणित सीखते हैं। इस डिजिटल तकनीक से बच्चों में पढ़ाई के प्रति रुचि बढ़ती है, स्कूल छोड़ने की दर घटती है और दूरदराज के गांवों में भी गुणवत्तापूर्ण शिक्षा की पहुंच संभव हो सकी है।`
      }
    ]
  },
  {
    bookId: 'book-patent-jurisprudence',
    bookTitle: 'Indian Patent Jurisprudence & Public Health',
    hindiTitle: 'भारतीय पेटेंट कानून और जनस्वास्थ्य सुरक्षा',
    authorId: 'auth-25',
    authorName: 'Prof. Shamnad Basheer (SpicyIP)',
    chapters: [
      {
        chapterId: 'ch-pat-01',
        chapterNumber: 1,
        chapterTitle: 'Section 3(d), Evergreening Prevention, and Compulsory Licences',
        content: `The Indian Patents Act (1970) as amended strikes a delicate balance between incentivizing pharmaceutical innovation and safeguarding affordable public healthcare. Section 3(d) strictly prohibits the patenting of mere derivatives or new forms of known pharmaceutical substances unless they demonstrate significantly enhanced therapeutic efficacy—preventing evergreen patent extensions. Compulsory licensing provisions under Section 84 allow domestic generic manufacturers to supply life-saving drugs at affordable prices during health emergencies.
भारतीय पेटेंट अधिनियम 1970 की धारा 3(d) दवाओं के पेटेंट के क्षेत्र में विश्व स्तर पर एक ऐतिहासिक कानून है। यह बहुराष्ट्रीय दवा कंपनियों द्वारा पुरानी दवाओं के मामूली रूप बदलकर बार-बार पेटेंट बढ़ाने (एवरग्रीनिंग) पर कड़ा प्रतिबंध लगाती है। नया पेटेंट केवल तभी दिया जा सकता है जब दवा में चिकित्सीय प्रभावशीलता का स्पष्ट प्रमाण हो। इसके साथ धारा 84 में अनिवार्य लाइसेंसिंग का प्रावधान है, ताकि जीवन रक्षक दवाएं आम जनता को सस्ती दरों पर उपलब्ध हो सकें।`
      }
    ]
  }
];

/**
 * Seeds all test books and chapters into the RAG retriever.
 */
export function seedEvaluationCorpus(retriever: RagHybridRetriever): number {
  const store = retriever.getStore();
  let totalChunks = 0;

  for (const book of SEED_BOOKS) {
    for (const ch of book.chapters) {
      const chunks = chunkDocument({
        entityId: ch.chapterId,
        bookId: book.bookId,
        bookTitle: book.bookTitle,
        hindiTitle: book.hindiTitle,
        chapterId: ch.chapterId,
        chapterNumber: ch.chapterNumber,
        chapterTitle: ch.chapterTitle,
        authorId: book.authorId,
        authorName: book.authorName,
        language: 'en', // Bilingual chunks contains both en and hi
        content: ch.content,
        accessLevel: 'free',
        aiOptIn: true,
      });

      store.bulkIndexChunks(chunks);
      totalChunks += chunks.length;
    }
  }

  return totalChunks;
}

/**
 * Executes the 50-pair evaluation benchmark and calculates recall metrics.
 */
export function runEvaluationBenchmark(
  retriever: RagHybridRetriever,
  evalSet: RagEvalPair[] = EVAL_DATASET
): RagEvalReport {
  let hitsAt1 = 0;
  let hitsAt3 = 0;
  let hitsAt5 = 0;
  let reciprocalRankSum = 0;

  for (const item of evalSet) {
    const res = retriever.retrieve({
      query: item.query,
      limit: 5,
    });

    let foundRank = 0; // 1-based rank
    for (let i = 0; i < res.citations.length; i++) {
      const cit = res.citations[i];
      if (cit.bookId === item.expectedBookId) {
        foundRank = i + 1;
        break;
      }
    }

    if (foundRank === 1) {
      hitsAt1++;
      hitsAt3++;
      hitsAt5++;
      reciprocalRankSum += 1.0;
    } else if (foundRank === 2 || foundRank === 3) {
      hitsAt3++;
      hitsAt5++;
      reciprocalRankSum += 1.0 / foundRank;
    } else if (foundRank === 4 || foundRank === 5) {
      hitsAt5++;
      reciprocalRankSum += 1.0 / foundRank;
    }
  }

  const total = evalSet.length;
  const recallAt1 = parseFloat((hitsAt1 / total).toFixed(4));
  const recallAt3 = parseFloat((hitsAt3 / total).toFixed(4));
  const recallAt5 = parseFloat((hitsAt5 / total).toFixed(4));
  const mrr = parseFloat((reciprocalRankSum / total).toFixed(4));
  const passed = recallAt5 >= 0.8;

  return {
    totalQueries: total,
    hitsAt1,
    hitsAt3,
    hitsAt5,
    recallAt1,
    recallAt3,
    recallAt5,
    mrr,
    passed,
    targetThreshold: 0.8,
    timestamp: new Date().toISOString(),
  };
}

