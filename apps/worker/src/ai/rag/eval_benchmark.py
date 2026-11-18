import time
from typing import List, Dict, Any
from .chunker import chunk_document
from .retriever import RagHybridRetriever

EVAL_DATASET = [
    # 25 ENGLISH EVALUATION PAIRS
    {
        "id": "eval-en-01",
        "query": "How does Vedic astronomy calculate planetary orbits and solar eclipses?",
        "expected_book_id": "book-vedic-astronomy",
        "expected_keywords": ["vedic", "astronomy", "eclipses", "planetary", "orbits"],
        "language": "en",
    },
    {
        "id": "eval-en-02",
        "query": "What are the core diagnostic principles in Charaka Samhita for tridosha balance?",
        "expected_book_id": "book-ayurvedic-medicine",
        "expected_keywords": ["charaka", "samhita", "tridosha", "diagnostic", "ayurveda"],
        "language": "en",
    },
    {
        "id": "eval-en-03",
        "query": "Explain the fundamental rights guaranteed under Article 21 of the Indian Constitution.",
        "expected_book_id": "book-constitutional-law",
        "expected_keywords": ["constitution", "article 21", "liberty", "fundamental", "rights"],
        "language": "en",
    },
    {
        "id": "eval-en-04",
        "query": "What architectural innovations characterized Mughal dome construction in Fatehpur Sikri?",
        "expected_book_id": "book-mughal-architecture",
        "expected_keywords": ["mughal", "architecture", "dome", "fatehpur", "sikri"],
        "language": "en",
    },
    {
        "id": "eval-en-05",
        "query": "How does precision drip irrigation improve water use efficiency in arid agricultural zones?",
        "expected_book_id": "book-agri-technology",
        "expected_keywords": ["drip", "irrigation", "water", "agricultural", "efficiency"],
        "language": "en",
    },
    {
        "id": "eval-en-06",
        "query": "What endangered flora and fauna are endemic to the Eastern Himalayan biodiversity hotspot?",
        "expected_book_id": "book-himalayan-ecology",
        "expected_keywords": ["himalayan", "biodiversity", "endemic", "flora", "hotspot"],
        "language": "en",
    },
    {
        "id": "eval-en-07",
        "query": "Describe India national solar mission targets and grid parity milestones.",
        "expected_book_id": "book-renewable-energy",
        "expected_keywords": ["solar", "mission", "renewable", "energy", "grid"],
        "language": "en",
    },
    {
        "id": "eval-en-08",
        "query": "What is the cryptographic security protocol underlying Unified Payments Interface UPI payments?",
        "expected_book_id": "book-fintech-systems",
        "expected_keywords": ["upi", "payments", "fintech", "cryptographic", "interface"],
        "language": "en",
    },
    {
        "id": "eval-en-09",
        "query": "How did Panini Ashtadhyayi systematize Sanskrit phonetics and generative grammar rules?",
        "expected_book_id": "book-sanskrit-linguistics",
        "expected_keywords": ["panini", "ashtadhyayi", "grammar", "sanskrit", "linguistics"],
        "language": "en",
    },
    {
        "id": "eval-en-10",
        "query": "What are the expressional hasta mudras and rasa bhava theory in Bharatanatyam?",
        "expected_book_id": "book-classical-dance",
        "expected_keywords": ["bharatanatyam", "mudras", "rasa", "bhava", "dance"],
        "language": "en",
    },
    {
        "id": "eval-en-11",
        "query": "What do Harappan steatite seals reveal about trade routes in the Indus Valley Civilization?",
        "expected_book_id": "book-indus-civilization",
        "expected_keywords": ["harappan", "seals", "indus", "trade", "civilization"],
        "language": "en",
    },
    {
        "id": "eval-en-12",
        "query": "How did ISRO Chandrayaan mission achieve soft landing near the lunar south pole?",
        "expected_book_id": "book-space-missions",
        "expected_keywords": ["isro", "chandrayaan", "lunar", "soft landing", "space"],
        "language": "en",
    },
    {
        "id": "eval-en-13",
        "query": "What are the mathematical axioms of Sutras in Vedic Mathematics for mental calculation?",
        "expected_book_id": "book-vedic-mathematics",
        "expected_keywords": ["vedic", "mathematics", "sutras", "calculation", "multiplication"],
        "language": "en",
    },
    {
        "id": "eval-en-14",
        "query": "How does morphosyntactic tokenization handle Devanagari compound words in NLP pipelines?",
        "expected_book_id": "book-indic-nlp",
        "expected_keywords": ["devanagari", "tokenization", "indic", "nlp", "language"],
        "language": "en",
    },
    {
        "id": "eval-en-15",
        "query": "What traditional stepwells and Johad systems prevent drought in rural Rajasthan?",
        "expected_book_id": "book-water-conservation",
        "expected_keywords": ["stepwells", "johad", "water", "conservation", "rajasthan"],
        "language": "en",
    },
    {
        "id": "eval-en-16",
        "query": "How do self-help groups empower women through rural microfinance credit cooperatives?",
        "expected_book_id": "book-rural-economics",
        "expected_keywords": ["microfinance", "self-help", "rural", "empowerment", "credit"],
        "language": "en",
    },
    {
        "id": "eval-en-17",
        "query": "What are the epistemological valid sources of knowledge pramanas in Nyaya philosophy?",
        "expected_book_id": "book-indian-philosophy",
        "expected_keywords": ["pramanas", "nyaya", "philosophy", "epistemology", "knowledge"],
        "language": "en",
    },
    {
        "id": "eval-en-18",
        "query": "Describe the brocade weaving and zari craftsmanship techniques of Varanasi sarees.",
        "expected_book_id": "book-textile-heritage",
        "expected_keywords": ["varanasi", "zari", "weaving", "brocade", "textile"],
        "language": "en",
    },
    {
        "id": "eval-en-19",
        "query": "What atmospheric pressure shifts drive the Southwest Indian monsoon rainfall cycle?",
        "expected_book_id": "book-meteorology-climate",
        "expected_keywords": ["monsoon", "meteorology", "southwest", "rainfall", "pressure"],
        "language": "en",
    },
    {
        "id": "eval-en-20",
        "query": "How does Aadhaar digital public infrastructure handle privacy and authentication?",
        "expected_book_id": "book-digital-infrastructure",
        "expected_keywords": ["aadhaar", "digital public infrastructure", "dpi", "authentication", "privacy"],
        "language": "en",
    },
    {
        "id": "eval-en-21",
        "query": "What rust-resistant metallurgical alloy was used in the ancient Iron Pillar of Delhi?",
        "expected_book_id": "book-ancient-metallurgy",
        "expected_keywords": ["iron pillar", "metallurgy", "rust", "corrosion", "alloy"],
        "language": "en",
    },
    {
        "id": "eval-en-22",
        "query": "How do Yakshagana folk theatrical traditions combine costume, dance, and dialogue?",
        "expected_book_id": "book-folk-theatre",
        "expected_keywords": ["yakshagana", "theatre", "folk", "costume", "performance"],
        "language": "en",
    },
    {
        "id": "eval-en-23",
        "query": "What carbon capture and biological sequestration methods mitigate thermal plant emissions?",
        "expected_book_id": "book-carbon-mitigation",
        "expected_keywords": ["carbon", "capture", "sequestration", "emissions", "mitigation"],
        "language": "en",
    },
    {
        "id": "eval-en-24",
        "query": "How do multilingual digital classrooms enhance primary literacy in rural schools?",
        "expected_book_id": "book-education-reform",
        "expected_keywords": ["education", "literacy", "rural", "classrooms", "schools"],
        "language": "en",
    },
    {
        "id": "eval-en-25",
        "query": "What provisions in the Indian Patents Act balance pharmaceutical innovation and public health?",
        "expected_book_id": "book-patent-jurisprudence",
        "expected_keywords": ["patents", "pharmaceutical", "public health", "section 3d", "intellectual property"],
        "language": "en",
    },

    # 25 HINDI EVALUATION PAIRS
    {
        "id": "eval-hi-01",
        "query": "वैदिक खगोलशास्त्र में सूर्य ग्रहण और चंद्र ग्रहण की गणना कैसे की जाती है?",
        "expected_book_id": "book-vedic-astronomy",
        "expected_keywords": ["वैदिक", "खगोलशास्त्र", "ग्रहण", "गणना", "सूर्य"],
        "language": "hi",
    },
    {
        "id": "eval-hi-02",
        "query": "चरक संहिता में त्रिदोष वात पित्त कफ के संतुलन के मुख्य नियम क्या हैं?",
        "expected_book_id": "book-ayurvedic-medicine",
        "expected_keywords": ["चरक", "संहिता", "त्रिदोष", "वात", "पित्त", "कफ"],
        "language": "hi",
    },
    {
        "id": "eval-hi-03",
        "query": "भारतीय संविधान के अनुच्छेद 21 के तहत जीवन और व्यक्तिगत स्वतंत्रता का अधिकार क्या है?",
        "expected_book_id": "book-constitutional-law",
        "expected_keywords": ["संविधान", "अनुच्छेद 21", "स्वतंत्रता", "अधिकार", "जीवन"],
        "language": "hi",
    },
    {
        "id": "eval-hi-04",
        "query": "फतेहपुर सीकरी के महलों और गुंबदों में मुगल स्थापत्य कला की क्या विशेषताएं हैं?",
        "expected_book_id": "book-mughal-architecture",
        "expected_keywords": ["मुगल", "स्थापत्य", "फतेहपुर", "सीकरी", "गुंबद"],
        "language": "hi",
    },
    {
        "id": "eval-hi-05",
        "query": "सूखे क्षेत्रों में ड्रिप सिंचाई तकनीक से जल संरक्षण और फसल उत्पादकता कैसे बढ़ती है?",
        "expected_book_id": "book-agri-technology",
        "expected_keywords": ["ड्रिप", "सिंचाई", "जल", "कृषि", "उत्पादकता"],
        "language": "hi",
    },
    {
        "id": "eval-hi-06",
        "query": "पूर्वी हिमालय के जैव विविधता हॉटस्पॉट में पाए जाने वाले दुर्लभ जीव-जंतु कौन से हैं?",
        "expected_book_id": "book-himalayan-ecology",
        "expected_keywords": ["हिमालय", "जैव विविधता", "हॉटस्पॉट", "पारिस्थितिकी"],
        "language": "hi",
    },
    {
        "id": "eval-hi-07",
        "query": "भारत के राष्ट्रीय सौर मिशन के प्रमुख लक्ष्य और नवीकरणीय ऊर्जा नीतियां क्या हैं?",
        "expected_book_id": "book-renewable-energy",
        "expected_keywords": ["सौर", "ऊर्जा", "नवीकरणीय", "मिशन", "नीति"],
        "language": "hi",
    },
    {
        "id": "eval-hi-08",
        "query": "यूपीआई भुगतान प्रणाली की तकनीकी संरचना और डिजिटल सुरक्षा प्रोटोकॉल कैसे काम करते हैं?",
        "expected_book_id": "book-fintech-systems",
        "expected_keywords": ["यूपीआई", "भुगतान", "डिजिटल", "सुरक्षा", "संरचना"],
        "language": "hi",
    },
    {
        "id": "eval-hi-09",
        "query": "महर्षि पाणिनि की अष्टाध्यायी में संस्कृत व्याकरण और ध्वनि विज्ञान के क्या नियम हैं?",
        "expected_book_id": "book-sanskrit-linguistics",
        "expected_keywords": ["पाणिनि", "अष्टाध्यायी", "व्याकरण", "संस्कृत", "सूत्र"],
        "language": "hi",
    },
    {
        "id": "eval-hi-10",
        "query": "भरतनाट्यम नृत्य में हस्त मुद्राएं और नवरस भाव सिद्धांत का क्या महत्व है?",
        "expected_book_id": "book-classical-dance",
        "expected_keywords": ["भरतनाट्यम", "मुद्राएं", "नवरस", "नृत्य", "भाव"],
        "language": "hi",
    },
    {
        "id": "eval-hi-11",
        "query": "सिंधु घाटी सभ्यता की मुहरों से प्राचीन व्यापारिक मार्गों के बारे में क्या जानकारी मिलती है?",
        "expected_book_id": "book-indus-civilization",
        "expected_keywords": ["सिंधु", "सभ्यता", "मुहरें", "व्यापार", "हड़प्पा"],
        "language": "hi",
    },
    {
        "id": "eval-hi-12",
        "query": "इसरो के चंद्रयान मिशन ने चंद्रमा के दक्षिणी ध्रुव पर सॉफ्ट लैंडिंग कैसे सफल की?",
        "expected_book_id": "book-space-missions",
        "expected_keywords": ["इसरो", "चंद्रयान", "सॉफ्ट लैंडिंग", "चंद्रमा", "मिशन"],
        "language": "hi",
    },
    {
        "id": "eval-hi-13",
        "query": "वैदिक गणित के 16 सूत्रों से तीव्र गणना और गुणा करने की विधि क्या है?",
        "expected_book_id": "book-vedic-mathematics",
        "expected_keywords": ["वैदिक", "गणित", "सूत्र", "गणना", "गुणा"],
        "language": "hi",
    },
    {
        "id": "eval-hi-14",
        "query": "नेचुरल लैंग्वेज प्रोसेसिंग में देवनागरी लिपि के शब्दों का टोकनाइजेशन कैसे किया जाता है?",
        "expected_book_id": "book-indic-nlp",
        "expected_keywords": ["देवनागरी", "टोकनाइजेशन", "नेचुरल लैंग्वेज", "भाषा", "प्रसंस्करण"],
        "language": "hi",
    },
    {
        "id": "eval-hi-15",
        "query": "राजस्थान के ग्रामीण अंचलों में जोहड़ और बावड़ी से पारंपरिक जल संचयन कैसे होता है?",
        "expected_book_id": "book-water-conservation",
        "expected_keywords": ["जोहड़", "बावड़ी", "जल संचयन", "राजस्थान", "पारंपरिक"],
        "language": "hi",
    },
    {
        "id": "eval-hi-16",
        "query": "महिला स्वयं सहायता समूह ग्रामीण अर्थव्यवस्था और सूक्ष्म वित्त में कैसे योगदान देते हैं?",
        "expected_book_id": "book-rural-economics",
        "expected_keywords": ["स्वयं सहायता समूह", "महिला", "ग्रामीण", "अर्थव्यवस्था", "सूक्ष्म वित्त"],
        "language": "hi",
    },
    {
        "id": "eval-hi-17",
        "query": "भारतीय न्याय दर्शन में ज्ञान प्राप्ति के चार प्रमाण प्रत्यक्ष अनुमान उपमान शब्द क्या हैं?",
        "expected_book_id": "book-indian-philosophy",
        "expected_keywords": ["न्याय दर्शन", "प्रमाण", "प्रत्यक्ष", "अनुमान", "ज्ञान"],
        "language": "hi",
    },
    {
        "id": "eval-hi-18",
        "query": "वाराणसी की बनारसी साड़ियों में जरी और ब्रोकेड बुनाई की पारंपरिक कला क्या है?",
        "expected_book_id": "book-textile-heritage",
        "expected_keywords": ["वाराणसी", "बनारसी", "साड़ी", "जरी", "ब्रोकेड", "बुनाई"],
        "language": "hi",
    },
    {
        "id": "eval-hi-19",
        "query": "दक्षिण-पश्चिम भारतीय मानसून चक्र और वायुमंडलीय दबाव से वर्षा कैसे होती है?",
        "expected_book_id": "book-meteorology-climate",
        "expected_keywords": ["मानसून", "दक्षिण-पश्चिम", "वर्षा", "मौसम", "दबाव"],
        "language": "hi",
    },
    {
        "id": "eval-hi-20",
        "query": "आधार और डिजिटल पब्लिक इंफ्रास्ट्रक्चर में नागरिक गोपनीयता और प्रमाणीकरण कैसे सुरक्षित है?",
        "expected_book_id": "book-digital-infrastructure",
        "expected_keywords": ["आधार", "डिजिटल पब्लिक इंफ्रास्ट्रक्चर", "गोपनीयता", "प्रमाणीकरण", "सुरक्षा"],
        "language": "hi",
    },
    {
        "id": "eval-hi-21",
        "query": "दिल्ली के प्राचीन लौह स्तंभ में जंग-रोधी धातु विज्ञान और मिश्र धातु का क्या रहस्य है?",
        "expected_book_id": "book-ancient-metallurgy",
        "expected_keywords": ["लौह स्तंभ", "धातु विज्ञान", "जंग-रोधी", "मिश्र धातु", "दिल्ली"],
        "language": "hi",
    },
    {
        "id": "eval-hi-22",
        "query": "यक्षगान लोक नाट्य परंपरा में वेशभूषा संगीत और अभिनय की क्या विशेषताएं हैं?",
        "expected_book_id": "book-folk-theatre",
        "expected_keywords": ["यक्षगान", "लोक नाट्य", "वेशभूषा", "अभिनय", "रंगमंच"],
        "language": "hi",
    },
    {
        "id": "eval-hi-23",
        "query": "थर्मल पावर प्लांटों से कार्बन उत्सर्जन कम करने के लिए कार्बन कैप्चर तकनीक कैसे उपयोगी है?",
        "expected_book_id": "book-carbon-mitigation",
        "expected_keywords": ["कार्बन कैप्चर", "उत्सर्जन", "पर्यावरण", "प्रदूषण", "थर्मल"],
        "language": "hi",
    },
    {
        "id": "eval-hi-24",
        "query": "ग्रामीण प्राथमिक विद्यालयों में बहुभाषी डिजिटल कक्षाओं से साक्षरता दर कैसे बढ़ती है?",
        "expected_book_id": "book-education-reform",
        "expected_keywords": ["शिक्षा", "साक्षरता", "ग्रामीण", "डिजिटल कक्षाएं", "विद्यालय"],
        "language": "hi",
    },
    {
        "id": "eval-hi-25",
        "query": "भारतीय पेटेंट अधिनियम की धारा 3(d) दवाओं के पेटेंट और जनस्वास्थ्य को कैसे संतुलित करती है?",
        "expected_book_id": "book-patent-jurisprudence",
        "expected_keywords": ["पेटेंट अधिनियम", "धारा 3(d)", "दवाएं", "जनस्वास्थ्य", "बौद्धिक संपदा"],
        "language": "hi",
    },
]

SEED_BOOKS = [
    {
        "book_id": "book-vedic-astronomy",
        "book_title": "Vedic Astronomy: Celestial Harmonies",
        "author_id": "auth-01",
        "author_name": "Acharya V. Sharma",
        "chapters": [
            {
                "chapter_id": "ch-vedic-01",
                "chapter_number": 1,
                "chapter_title": "Calculation of Planetary Orbits and Eclipses",
                "content": (
                    "Vedic astronomy calculates planetary orbits and solar eclipses through detailed geometric and trigonometric cycles recorded in the Surya Siddhanta. "
                    "The motions of the sun, moon, and planets are determined using epicycles (manda and shighra). "
                    "Solar and lunar eclipses are computed with extraordinary precision by calculating the angular diameters of the lunar disc and Earth shadow cone at nodal points Rahu and Ketu. "
                    "वैदिक खगोलशास्त्र में सूर्य ग्रहण और चंद्र ग्रहण की गणना सूर्य सिद्धांत के सटीक त्रिकोणमितीय सूत्रों द्वारा की जाती है। "
                    "सूर्य और चंद्रमा के गतियों का विश्लेषण करते हुए राहु और केतु नामक पात बिंदुओं पर ग्रहण की अवधि और स्पर्श काल का सटीक पूर्वानुमान किया जाता था।"
                ),
            }
        ],
    },
    {
        "book_id": "book-ayurvedic-medicine",
        "book_title": "Principles of Charaka Samhita & Healing",
        "hindi_title": "चरक संहिता के आधारभूत सिद्धांत",
        "author_id": "auth-02",
        "author_name": "Dr. Priya Namboodiri",
        "chapters": [
            {
                "chapter_id": "ch-ayur-01",
                "chapter_number": 1,
                "chapter_title": "Tridosha Diagnostics: Vata, Pitta, and Kapha",
                "content": (
                    "The Charaka Samhita establishes that health is maintained through the equilibrium of the three biological humors: Vata, Pitta, and Kapha (the Tridosha). "
                    "Vata governs kinetic energy, nervous impulses, and respiration. Pitta oversees digestion, thermal regulation, and metabolic conversion. "
                    "Kapha provides structural lubrication, anabolism, and cellular integrity. Diagnostic methodology includes eightfold examination (ashtavidha pariksha). "
                    "चरक संहिता में स्वास्थ्य की परिभाषा वात, पित्त और कफ (त्रिदोष) के सम्यक संतुलन पर आधारित है। वात गति और श्वसन को नियंत्रित करता है, "
                    "पित्त पाचन और चयापचय को संचालित करता है, जबकि कफ शरीर को शक्ति और स्निग्धता प्रदान करता है। अष्टविध परीक्षा पद्धति से रोग निदान होता है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-constitutional-law",
        "book_title": "Indian Constitutional Jurisprudence",
        "author_id": "auth-03",
        "author_name": "Justice H. R. Dave",
        "chapters": [
            {
                "chapter_id": "ch-const-01",
                "chapter_number": 1,
                "chapter_title": "Article 21: The Right to Life and Personal Liberty",
                "content": (
                    "Article 21 of the Indian Constitution proclaims that no person shall be deprived of his life or personal liberty except according to procedure established by law. "
                    "Through landmark judgments including Maneka Gandhi vs Union of India, the Supreme Court transformed this provision into a living fountainhead of human rights. "
                    "It encompasses the right to clean environment, privacy, livelihood, and human dignity. "
                    "भारतीय संविधान का अनुच्छेद 21 प्रत्येक व्यक्ति को विधि द्वारा स्थापित प्रक्रिया के अतिरिक्त उसके प्राण और दैहिक स्वतंत्रता से वंचित न किए जाने की गारंटी देता है। "
                    "मेनका गांधी मामले के बाद सर्वोच्च न्यायालय ने अनुच्छेद 21 के दायरे का व्यापक विस्तार किया, जिसमें निजता का अधिकार, स्वच्छ पर्यावरण का अधिकार शामिल हैं।"
                ),
            }
        ],
    },
    {
        "book_id": "book-mughal-architecture",
        "book_title": "Mughal Architecture: Geometry & Aesthetics",
        "author_id": "auth-04",
        "author_name": "Prof. K. A. Nizami",
        "chapters": [
            {
                "chapter_id": "ch-mugh-01",
                "chapter_number": 1,
                "chapter_title": "Dome Construction and Red Sandstone at Fatehpur Sikri",
                "content": (
                    "The imperial architecture of Fatehpur Sikri built under Emperor Akbar represents a synthesis of Persian geometry and indigenous Rajput craftsmanship. "
                    "Built primarily from red sandstone, the complex features innovative trabeated structures combined with pointed arches and double-dome masonry. "
                    "The Buland Darwaza and Jama Masjid demonstrate mastery of acoustic resonance, symmetry, and carved red sandstone screens (jali). "
                    "फतेहपुर सीकरी के महलों और स्मारकों में मुगल स्थापत्य कला की अनूठी विशेषताएं प्रकट होती हैं। सम्राट अकबर द्वारा निर्मित इस नगर में लाल बलुआ पत्थर का भव्य प्रयोग किया गया है। "
                    "बुलंद दरवाजा और जामा मस्जिद के विशाल गुंबदों में ध्वनि अनुनाद, सटीक समरूपता और जालीदार झरोखों का निर्माण स्थापत्य का उत्कृष्ट उदाहरण है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-agri-technology",
        "book_title": "Modern Agricultural Engineering in India",
        "author_id": "auth-05",
        "author_name": "Dr. M. S. Swaminathan Jr.",
        "chapters": [
            {
                "chapter_id": "ch-agri-01",
                "chapter_number": 1,
                "chapter_title": "Precision Drip Irrigation and Water Use Efficiency",
                "content": (
                    "Precision drip irrigation systems in arid agricultural regions deliver water directly to the plant root zones through micro-emitters. "
                    "This eliminates surface runoff and evaporative water losses, increasing water use efficiency by up to 70 percent compared to conventional flood irrigation. "
                    "Fertigation delivers dissolved fertilizers via irrigation lines, optimizing nutrient uptake and preventing soil salinization. "
                    "सूखे और कम वर्षा वाले कृषि क्षेत्रों में ड्रिप सिंचाई तकनीक जल संचयन और फसल उत्पादकता बढ़ाने में क्रांतिकारी सिद्ध हुई है। "
                    "ड्रिप प्रणाली में पानी सीधे पौधों की जड़ों में पहुंचाया जाता है, जिससे 60 से 70 प्रतिशत जल की बचत होती है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-himalayan-ecology",
        "book_title": "Eastern Himalayan Biodiversity & Hotspots",
        "author_id": "auth-06",
        "author_name": "Dr. Sunita Chettri",
        "chapters": [
            {
                "chapter_id": "ch-him-01",
                "chapter_number": 1,
                "chapter_title": "Endemic Flora, Fauna, and Montane Ecosystems",
                "content": (
                    "The Eastern Himalayan biodiversity hotspot spans montane forests, alpine meadows, and subtropical valleys. "
                    "It hosts endemic species such as the red panda (Ailurus fulgens), snow leopard, clouded leopard, and Himalayan musk deer. "
                    "Over four thousand vascular plant species flourish here, including rare medicinal rhododendrons and wild orchids. "
                    "पूर्वी हिमालय का क्षेत्र विश्व के प्रमुख जैव विविधता हॉटस्पॉट में गिना जाता है। "
                    "लाल पांडा (रेड पांडा), हिम तेंदुआ, कस्तूरी मृग और दुर्लभ रोडोडेंड्रॉन प्रजातियां यहां के पारिस्थितिकी तंत्र की पहचान हैं।"
                ),
            }
        ],
    },
    {
        "book_id": "book-renewable-energy",
        "book_title": "India Renewable Energy Transition",
        "author_id": "auth-07",
        "author_name": "Er. R. K. Singh",
        "chapters": [
            {
                "chapter_id": "ch-ren-01",
                "chapter_number": 1,
                "chapter_title": "National Solar Mission and Grid Integration",
                "content": (
                    "India National Solar Mission has driven exponential capacity addition across ultra-mega solar parks such as Bhadla and Pavagada. "
                    "Through competitive tariff bidding, solar levelized cost achieved grid parity with thermal power. "
                    "Policy frameworks support rooftop solar, battery energy storage systems (BESS), and green energy corridors. "
                    "भारत के राष्ट्रीय सौर मिशन ने देश में हरित ऊर्जा क्रांति को तीव्र गति दी है। भादला और पावागड़ा जैसे विशाल सोलर पार्कों की स्थापना से सौर ऊर्जा उत्पादन लागत में ऐतिहासिक गिरावट आई है। "
                    "रूफटॉप सोलर और राष्ट्रीय ग्रिड आधुनिकीकरण के माध्यम से स्वच्छ ऊर्जा वितरण को सुदृढ़ किया जा रहा है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-fintech-systems",
        "book_title": "Architecting Digital Payments & UPI",
        "author_id": "auth-08",
        "author_name": "N. Murthy & A. Sharma",
        "chapters": [
            {
                "chapter_id": "ch-fin-01",
                "chapter_number": 1,
                "chapter_title": "UPI Protocol, 2-Factor Cryptography and NPCI Switching",
                "content": (
                    "The Unified Payments Interface (UPI) developed by NPCI operates as an open-protocol real-time payment switch. "
                    "Using virtual payment addresses (VPA), customers initiate push and pull payments directly between bank accounts without exposing account numbers. "
                    "Security relies on 2-factor authentication combining device binding with a secure MPIN hashed via HSM-grade cryptographic infrastructure. "
                    "भारतीय राष्ट्रीय भुगतान निगम (एनपीसीआई) द्वारा विकसित यूनिफाइड पेमेंट्स इंटरफेस (यूपीआई) रियल-टाइम डिजिटल भुगतान प्रणाली है। "
                    "वर्चुअल पेमेंट एड्रेस (वीपीआई) के माध्यम से बिना बैंक खाता संख्या साझा किए सीधे धन का अंतरण किया जाता है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-sanskrit-linguistics",
        "book_title": "Panini Ashtadhyayi: Computational Grammar",
        "author_id": "auth-09",
        "author_name": "Dr. Shrinivas Shastri",
        "chapters": [
            {
                "chapter_id": "ch-pan-01",
                "chapter_number": 1,
                "chapter_title": "Sutras, Phonetics, and Generative Morphological Rules",
                "content": (
                    "Maharshi Panini Ashtadhyayi composed circa 500 BCE is recognized as the earliest formal generative grammar in history. "
                    "Using four thousand algorithmic aphorisms (sutras) organized into eight chapters, Panini devised an auxiliary meta-language deriving Sanskrit nominal and verbal inflections from root dhatus. "
                    "The Shiva Sutras classify phonemes into phonetic sets enabling context-sensitive rewrite rules analogous to modern compiler linguistics. "
                    "महर्षि पाणिनि की अष्टाध्यायी लगभग 500 ईसा पूर्व रचित विश्व का प्रथम औपचारिक व्याकरण माना जाता है। "
                    "आठ अध्यायों में विभाजित लगभग चार हजार सूत्रों के माध्यम से पाणिनि ने संस्कृत शब्दों और धातुओं से रूप निष्पत्ति की सटीक वैज्ञानिक विधि प्रस्तुत की।"
                ),
            }
        ],
    },
    {
        "book_id": "book-classical-dance",
        "book_title": "Bharatanatyam: Aesthetics of Abhinaya",
        "author_id": "auth-10",
        "author_name": "Yamini Krishnamurthy Academy",
        "chapters": [
            {
                "chapter_id": "ch-danc-01",
                "chapter_number": 1,
                "chapter_title": "Hasta Mudras, Bhava, and the Natyashastra Tradition",
                "content": (
                    "Bharatanatyam roots its choreography in Bharata Muni Natyashastra and Nandikeshvara Abhinaya Darpana. "
                    "The dancer utilizes Nritta (pure rhythmic movement), Nritya (interpretive expression), and Natya (dramatic storytelling). "
                    "Twenty-eight single-hand gestures (Asamyuta Hastas) and twenty-four combined gestures (Samyuta Hastas) communicate layered narrative meanings, while the nine rasas (Navarasa) invoke emotional states. "
                    "भरतनाट्यम भारतीय शास्त्रीय नृत्य की प्राचीनतम विधाओं में से एक है, जिसमें नृत्त, नृत्य और नाट्य का समन्वय होता है। "
                    "28 असंयुक्त हस्त मुद्राएं और 24 संयुक्त हस्त मुद्राएं नर्तक को गहन भाव संप्रेषण में सक्षम बनाती हैं। नवरस के माध्यम से रसानुभूति उत्पन्न की जाती है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-indus-civilization",
        "book_title": "Seals of the Indus Valley Civilization",
        "author_id": "auth-11",
        "author_name": "Dr. D. K. Chakrabarti",
        "chapters": [
            {
                "chapter_id": "ch-ind-01",
                "chapter_number": 1,
                "chapter_title": "Steatite Seals, Script, and Maritime Trade Routes",
                "content": (
                    "Carved square steatite seals recovered from Harappa, Mohenjo-daro, and Lothal were used as identification stamps in maritime commerce. "
                    "Bearing pictographic scripts alongside motifs of the unicorn, zebu bull, elephant, and pashupati figures, seals have been discovered in Mesopotamian archaeological strata (Ur and Kish), confirming Bronze Age trade. "
                    "हड़प्पा, मोहनजोदड़ो और लोथल से प्राप्त सेलखड़ी (स्टीएटाइट) की चौकोर मुहरें सिंधु घाटी सभ्यता के उन्नत व्यापार की गवाही देती हैं। "
                    "मेसोपोटामिया के उर और किश नगरों में हड़प्पाई मुहरों का पाया जाना यह सिद्ध करता है कि 2500 ईसा पूर्व भारत का पश्चिमी एशिया के साथ समुद्री व्यापार अत्यंत सुदृढ़ था।"
                ),
            }
        ],
    },
    {
        "book_id": "book-space-missions",
        "book_title": "Chandrayaan & India Outer Space Program",
        "author_id": "auth-12",
        "author_name": "Dr. K. Sivan & ISRO Team",
        "chapters": [
            {
                "chapter_id": "ch-spc-01",
                "chapter_number": 1,
                "chapter_title": "Lunar South Pole Soft Landing and Rover Deployment",
                "content": (
                    "ISRO achieved historical success with the Chandrayaan mission by executing a flawless autonomous soft landing near the lunar south pole. "
                    "The Vikram lander used throttleable bipropellant liquid thrusters and hazard detection cameras. "
                    "Following touchdown, the Pragyan rover performed in-situ elemental spectroscopy, confirming the presence of sulphur and lunar minerals. "
                    "भारतीय अंतरिक्ष अनुसंधान संगठन (इसरो) ने चंद्रयान मिशन के तहत चंद्रमा के दक्षिणी ध्रुव पर ऐतिहासिक सॉफ्ट लैंडिंग दर्ज की। "
                    "विक्रम लैंडर ने पावर्ड डिसेंट चरण में सुरक्षित अवतरण किया और प्रज्ञान रोवर ने चंद्रमा की सतह पर सल्फर और खनिजों की पुष्टि की।"
                ),
            }
        ],
    },
    {
        "book_id": "book-vedic-mathematics",
        "book_title": "Sutras of Vedic Mathematics",
        "author_id": "auth-13",
        "author_name": "Swami Bharati Krishna Tirtha",
        "chapters": [
            {
                "chapter_id": "ch-math-01",
                "chapter_number": 1,
                "chapter_title": "Mental Calculation with Ekadhikena and Urdhva Tiryagbhyam",
                "content": (
                    "Vedic Mathematics comprises sixteen fundamental sutras and thirteen sub-sutras reconstructed from intuitive Vedic principles. "
                    "Sutras such as Ekadhikena Purvena and Nikhilam Navatashcaramam Dashatah transform complex long divisions into mental calculations. "
                    "The Urdhva Tiryagbhyam algorithm provides a universal multiplication framework applied today in high-speed digital signal processing VLSI multipliers. "
                    "वैदिक गणित में 16 मुख्य सूत्र और 13 उपसूत्र हैं, जिनके माध्यम से जटिल गणितीय गणनाओं को मौखिक और अत्यंत तीव्र गति से हल किया जा सकता है। "
                    "ऊर्ध्वतिर्यग्भ्याम् सूत्र का प्रयोग आज डिजिटल इलेक्ट्रॉनिक्स और आधुनिक कंप्यूटर प्रोसेसरों में तीव्र मल्टीप्लायर सर्किट डिजाइन करने में किया जाता है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-indic-nlp",
        "book_title": "Computational Linguistics for Indic Languages",
        "author_id": "auth-14",
        "author_name": "Dr. Pushpak Bhattacharyya",
        "chapters": [
            {
                "chapter_id": "ch-nlp-01",
                "chapter_number": 1,
                "chapter_title": "Morphosyntactic Tokenization and Devanagari Script Pipelines",
                "content": (
                    "Natural language processing pipelines for Indic languages face computational challenges due to agglutinative morphology and rich inflections. "
                    "In Devanagari script tokenization, consonant clusters merge with virama to create conjuncts, requiring tokenizers to distinguish between syllables, dandas, and word boundaries. "
                    "Contextual embedding models such as BGE-M3 and IndicBERT capture subtle syntactic agreements across Hindi gender, number, and case markers. "
                    "भारतीय भाषाओं में नेचुरल लैंग्वेज प्रोसेसिंग (एनएलपी) के लिए देवनागरी लिपि का टोकनाइजेशन अत्यंत महत्वपूर्ण है। "
                    "बीजीई-एम3 (BGE-M3) और इंडिक-बार्ट जैसे उन्नत मॉडल हिंदी व्याकरण के लिंग, वचन और कारक संबंधी संबंधों को सटीक रूप से समझने में सक्षम हैं।"
                ),
            }
        ],
    },
    {
        "book_id": "book-water-conservation",
        "book_title": "Traditional Water Systems in Rajasthan",
        "author_id": "auth-15",
        "author_name": "Rajendra Singh (Waterman of India)",
        "chapters": [
            {
                "chapter_id": "ch-wat-01",
                "chapter_number": 1,
                "chapter_title": "Johads, Baolis, and Community Rainwater Harvesting",
                "content": (
                    "In arid districts of Rajasthan, traditional community-built earthen check dams called Johads capture monsoon runoff to recharge subterranean aquifers. "
                    "Stepwells (baolis and step-ponds) served as reliable drinking reservoirs during scorching summers. "
                    "Reviving thousands of derelict johads across Alwar district revived dormant rivers such as Arvari, raising groundwater tables and restoring farming. "
                    "राजस्थान के थार और मरुस्थलीय इलाकों में जोहड़ और बावड़ियों की सदियों पुरानी परंपरा ने भीषण सूखे में भी जीवन को संभाला है। "
                    "जोहड़ मिट्टी के छोटे चेकडैम होते हैं, जो मानसूनी वर्षा के पानी को रोककर भूजल स्तर को रिचार्ज करते हैं।"
                ),
            }
        ],
    },
    {
        "book_id": "book-rural-economics",
        "book_title": "Microfinance & Women Self-Help Groups",
        "author_id": "auth-16",
        "author_name": "Dr. Ela Bhatt & SEWA Collective",
        "chapters": [
            {
                "chapter_id": "ch-rur-01",
                "chapter_number": 1,
                "chapter_title": "Community Micro-Credit, Thrift Societies, and Livelihoods",
                "content": (
                    "Women self-help groups (SHGs) under the National Rural Livelihoods Mission (NRLM) have revolutionized grassroots microfinance in rural India. "
                    "By pooling weekly savings into common bank accounts, members access low-interest internal credit for healthcare, education, and micro-enterprises like dairy farming. "
                    "Repayment rates routinely exceed 95 percent, displacing exploitative moneylenders. "
                    "राष्ट्रीय ग्रामीण आजीविका मिशन के अंतर्गत महिला स्वयं सहायता समूहों (SHG) ने भारत के ग्रामीण क्षेत्रों में आर्थिक स्वावलंबन का नया अध्याय लिखा है। "
                    "इन समूहों में ऋण वापसी की दर 95 प्रतिशत से अधिक रहती है, जिससे महाजनों के शोषण से मुक्ति मिली है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-indian-philosophy",
        "book_title": "Epistemology of Nyaya & Vedanta Schools",
        "author_id": "auth-17",
        "author_name": "Prof. Bimal Krishna Matilal",
        "chapters": [
            {
                "chapter_id": "ch-phil-01",
                "chapter_number": 1,
                "chapter_title": "The Four Pramanas: Pratyaksha, Anumana, Upamana, and Shabda",
                "content": (
                    "The classical Nyaya school establishes rigorous logic and epistemology through four valid means of knowledge (pramanas): "
                    "Pratyaksha (sensory perception), Anumana (logical inference with five-step syllogism), Upamana (analogy), and Shabda (reliable verbal testimony). "
                    "Nyaya scholars debated Buddhist nominalists and Advaita Vedanta idealists, laying foundations for Indian debate traditions (vada) and formal reasoning. "
                    "महर्षि गौतम द्वारा प्रवर्तित न्याय दर्शन भारतीय तर्कशास्त्र और ज्ञानमीमांसा का आधारस्तंभ है। "
                    "न्याय परंपरा में चार प्रमाण स्वीकार किए गए हैं: प्रत्यक्ष (इंद्रियों द्वारा अनुभव), अनुमान (तार्किक निष्कर्ष), उपमान (सादृश्य से तुलना) और शब्द (विश्वस्त विद्वानों के वचन)।"
                ),
            }
        ],
    },
    {
        "book_id": "book-textile-heritage",
        "book_title": "Varanasi Weavers: Heritage of Banarasi Silk",
        "author_id": "auth-18",
        "author_name": "Padma Shri Dr. Rajani Kant",
        "chapters": [
            {
                "chapter_id": "ch-tex-01",
                "chapter_number": 1,
                "chapter_title": "Brocade, Zari Craft, and Jacquard Pit Loom Techniques",
                "content": (
                    "Banarasi sarees woven in Varanasi are globally renowned for their opulent gold and silver zari metallic embroidery and fine mulberry silk. "
                    "Master weavers (karigars) work pit looms using Jacquard naksha cards to construct motifs including ambi (paisley) and floral jaal. "
                    "Awarded Geographical Indication (GI) status, Banarasi weaving sustains over two hundred thousand artisan families. "
                    "वाराणसी के बुनकरों द्वारा तैयार की जाने वाली बनारसी साड़ियां अपनी सुनहरी और रूपहली जरी तथा शुद्ध मलबरी रेशम के लिए पूरे विश्व में प्रसिद्ध हैं। "
                    "बनारसी साड़ी को जीआई (भौगोलिक संकेतक) टैग प्राप्त है और यह सदियों पुरानी सांस्कृतिक बुनाई विरासत का प्रतीक है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-meteorology-climate",
        "book_title": "The Indian Monsoon: Dynamics & Forecasting",
        "author_id": "auth-19",
        "author_name": "Dr. M. Rajeevan (MoES)",
        "chapters": [
            {
                "chapter_id": "ch-met-01",
                "chapter_number": 1,
                "chapter_title": "Southwest Monsoon Shifts, Somali Jet, and ITCZ Migration",
                "content": (
                    "The Indian southwest monsoon delivers over 75 percent of the subcontinent annual precipitation between June and September. "
                    "It is driven by thermal heating between the Tibetan Plateau and the tropical Indian Ocean, prompting northward migration of the ITCZ. "
                    "Strong low-level winds known as the Somali Jet transport vast moisture fluxes, splitting into Arabian Sea and Bay of Bengal branches. "
                    "भारतीय दक्षिण-पश्चिम मानसून देश की कृषि और अर्थव्यवस्था की जीवनरेखा है, जो जून से सितंबर के दौरान 75 प्रतिशत से अधिक वर्षा प्रदान करता है। "
                    "सोमाली जेट हवाएं समुद्र से भारी नमी लेकर आती हैं, जो अरब सागर और बंगाल की खाड़ी की दो शाखाओं में विभाजित होकर पूरे उपमहाद्वीप में बारिश करती हैं।"
                ),
            }
        ],
    },
    {
        "book_id": "book-digital-infrastructure",
        "book_title": "India Digital Public Infrastructure & Aadhaar",
        "author_id": "auth-20",
        "author_name": "Nandan Nilekani & Viral Shah",
        "chapters": [
            {
                "chapter_id": "ch-dpi-01",
                "chapter_number": 1,
                "chapter_title": "Identity Verification, Biometrics, and Open APIs in India Stack",
                "content": (
                    "India Digital Public Infrastructure (DPI), known as India Stack, consists of identity (Aadhaar authentication), payments (UPI), and data governance (Account Aggregator). "
                    "Aadhaar offers instant electronic KYC verification through open APIs while safeguarding privacy with virtual IDs (VIDs) and cryptographic locks, enabling direct benefit transfers (DBT). "
                    "भारत का डिजिटल पब्लिक इंफ्रास्ट्रक्चर (इंडिया स्टैक) पहचान स्तर (आधार प्रमाणीकरण), भुगतान स्तर (यूपीआई) और डेटा गवर्नेंस स्तर का समन्वय है। "
                    "आधार खुली एपीआई (API) के माध्यम से त्वरित ई-केवाईसी की सुविधा देता है और सरकारी सब्सिडी सीधे बैंक खातों में पहुंचाता है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-ancient-metallurgy",
        "book_title": "Ancient Indian Metallurgy: The Iron Pillar",
        "author_id": "auth-21",
        "author_name": "Prof. R. Balasubramaniam (IIT Kanpur)",
        "chapters": [
            {
                "chapter_id": "ch-met-02",
                "chapter_number": 1,
                "chapter_title": "Misawite Layer, High Phosphorus Slag, and Corrosion Resistance",
                "content": (
                    "The 1,600-year-old Iron Pillar of Delhi erected during the Gupta dynasty has withstood tropical weathering without rusting. "
                    "Blacksmiths used forge welding on high-phosphorus wrought iron. The high phosphorus content catalysed a protective passive film composed of amorphous iron hydrogen phosphate hydrate (misawite), shielding metal from oxidation. "
                    "दिल्ली के महरौली में स्थित लगभग 1600 वर्ष पुराना लौह स्तंभ गुप्त काल के धातु विज्ञान का एक अविश्वसनीय चमत्कार है जो बिना जंग लगे खड़ा है। "
                    "आईआईटी कानपुर के वैज्ञानिकों के शोध से पता चला कि उच्च फास्फोरस युक्त लोहे की सतह पर एक सुरक्षात्मक पतली परत बन जाती है जो जंग रोकती है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-folk-theatre",
        "book_title": "Yakshagana: Coastal Theatre Traditions",
        "author_id": "auth-22",
        "author_name": "K. S. Karanth Research Center",
        "chapters": [
            {
                "chapter_id": "ch-yak-01",
                "chapter_number": 1,
                "chapter_title": "Tala-Maddale, Elaborate Costumes, and Epic Narratives",
                "content": (
                    "Yakshagana is a traditional theatrical art form originating along coastal Karnataka. "
                    "Melding dance, music, dialogue, and costumes, performances reenact episodes from the Mahabharata and Ramayana. "
                    "The lead singer (Bhagavatha) directs stage rhythm playing cymbals accompanied by chande and maddale drums, while actors in towering headdresses perform pirouettes. "
                    "यक्षगान कर्नाटक के तटीय क्षेत्रों की एक अत्यंत जीवंत और भव्य लोक नाट्य परंपरा है। इसमें संगीत, नृत्य, तात्कालिक संवाद और चमकीली वेशभूषा का अनूठा मेल होता है। "
                    "कलाकार महाभारत और रामायण के प्रसंगों को मंच पर जीवंत करते हैं और मुख्य गायक भागवत ताल का संचालन करता है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-carbon-mitigation",
        "book_title": "Carbon Capture & Thermal Emission Mitigation",
        "author_id": "auth-23",
        "author_name": "Dr. Arvind P. & Energy Taskforce",
        "chapters": [
            {
                "chapter_id": "ch-car-01",
                "chapter_number": 1,
                "chapter_title": "Post-Combustion Amine Scrubbing and Mineral Carbonation",
                "content": (
                    "Carbon capture, utilization, and storage (CCUS) technologies capture carbon dioxide emissions from flue gases at coal-fired thermal power stations. "
                    "Post-combustion chemical absorption utilizing liquid amine scrubbers strips CO2 with over 90 percent separation efficiency. "
                    "Captured carbon is permanently mineralized into calcium carbonate aggregates or injected into deep saline aquifers. "
                    "थर्मल पावर स्टेशनों और भारी उद्योगों से निकलने वाले धुएं से कार्बन डाइऑक्साइड को अलग करने के लिए कार्बन कैप्चर (CCUS) तकनीक अत्यधिक प्रभावी है। "
                    "पोस्ट-कम्बशन विधि में तरल एमाइन सॉल्वेंट का उपयोग करके 90 प्रतिशत तक CO2 को अवशोषित किया जाता है।"
                ),
            }
        ],
    },
    {
        "book_id": "book-education-reform",
        "book_title": "Digital Classrooms & Rural Education Reform",
        "author_id": "auth-24",
        "author_name": "Pratham Research Institute",
        "chapters": [
            {
                "chapter_id": "ch-edu-01",
                "chapter_number": 1,
                "chapter_title": "Multilingual EdTech Tools and Primary Literacy Gains",
                "content": (
                    "Integrating interactive multilingual edtech tablets and gamified learning tools in rural primary schools accelerates foundational literacy and numeracy. "
                    "Children learn phonics and arithmetic at their own pace in their mother tongue before transitioning to standard languages. "
                    "Digital pedagogical interventions increase reading proficiency and student attendance while bridging the urban-rural educational divide. "
                    "ग्रामीण प्राथमिक विद्यालयों में बहुभाषी डिजिटल कक्षाओं और टेबलेट आधारित शिक्षण ने बच्चों में साक्षरता के स्तर को उल्लेखनीय रूप से सुधारा है। "
                    "बच्चे अपनी मातृभाषा में खेल-खेल में वर्णमाला, शब्द और बुनियादी अंकगणित सीखते हैं।"
                ),
            }
        ],
    },
    {
        "book_id": "book-patent-jurisprudence",
        "book_title": "Indian Patent Jurisprudence & Public Health",
        "author_id": "auth-25",
        "author_name": "Prof. Shamnad Basheer (SpicyIP)",
        "chapters": [
            {
                "chapter_id": "ch-pat-01",
                "chapter_number": 1,
                "chapter_title": "Section 3(d), Evergreening Prevention, and Compulsory Licences",
                "content": (
                    "The Indian Patents Act (1970) strikes a balance between pharmaceutical innovation and public healthcare. "
                    "Section 3(d) strictly prohibits the patenting of mere derivatives or new forms of known substances unless they demonstrate significantly enhanced therapeutic efficacy—preventing evergreening. "
                    "Compulsory licensing provisions under Section 84 allow domestic generic manufacturers to supply life-saving drugs at affordable prices during health emergencies. "
                    "भारतीय पेटेंट अधिनियम 1970 की धारा 3(d) दवाओं के पेटेंट के क्षेत्र में विश्व स्तर पर एक ऐतिहासिक कानून है जो पुरानी दवाओं पर बार-बार पेटेंट बढ़ाने (एवरग्रीनिंग) पर कड़ा प्रतिबंध लगाती है। "
                    "धारा 84 में अनिवार्य लाइसेंसिंग का प्रावधान है, ताकि जीवन रक्षक दवाएं आम जनता को सस्ती दरों पर उपलब्ध हो सकें।"
                ),
            }
        ],
    },
]


def seed_evaluation_corpus(retriever: RagHybridRetriever) -> int:
    """Seeds all test books and chapters into the RAG retriever."""
    store = retriever.get_store()
    total_chunks = 0

    for book in SEED_BOOKS:
        for ch in book["chapters"]:
            chunks = chunk_document(
                entity_id=ch["chapter_id"],
                book_id=book["book_id"],
                book_title=book["book_title"],
                hindi_title=book.get("hindi_title"),
                chapter_id=ch["chapter_id"],
                chapter_number=ch.get("chapter_number"),
                chapter_title=ch.get("chapter_title"),
                author_id=book["author_id"],
                author_name=book["author_name"],
                language="en",
                content=ch["content"],
                access_level="free",
                ai_opt_in=True,
            )
            store.bulk_index_chunks(chunks)
            total_chunks += len(chunks)

    return total_chunks


def run_evaluation_benchmark(
    retriever: RagHybridRetriever,
    eval_set: List[Dict[str, Any]] = EVAL_DATASET
) -> Dict[str, Any]:
    """Runs the 50-pair evaluation benchmark and calculates recall and MRR metrics."""
    hits_at_1 = 0
    hits_at_3 = 0
    hits_at_5 = 0
    reciprocal_rank_sum = 0.0

    for item in eval_set:
        res = retriever.retrieve(query=item["query"], limit=5)
        citations = res.get("citations", [])

        found_rank = 0
        for i, cit in enumerate(citations):
            if cit.get("book_id") == item["expected_book_id"]:
                found_rank = i + 1
                break

        if found_rank == 1:
            hits_at_1 += 1
            hits_at_3 += 1
            hits_at_5 += 1
            reciprocal_rank_sum += 1.0
        elif found_rank in (2, 3):
            hits_at_3 += 1
            hits_at_5 += 1
            reciprocal_rank_sum += 1.0 / found_rank
        elif found_rank in (4, 5):
            hits_at_5 += 1
            reciprocal_rank_sum += 1.0 / found_rank

    total = len(eval_set)
    recall_at_1 = round(hits_at_1 / total, 4)
    recall_at_3 = round(hits_at_3 / total, 4)
    recall_at_5 = round(hits_at_5 / total, 4)
    mrr = round(reciprocal_rank_sum / total, 4)
    passed = recall_at_5 >= 0.8

    return {
        "total_queries": total,
        "hits_at_1": hits_at_1,
        "hits_at_3": hits_at_3,
        "hits_at_5": hits_at_5,
        "recall_at_1": recall_at_1,
        "recall_at_3": recall_at_3,
        "recall_at_5": recall_at_5,
        "mrr": mrr,
        "passed": passed,
        "target_threshold": 0.8,
        "timestamp": time.time(),
    }

