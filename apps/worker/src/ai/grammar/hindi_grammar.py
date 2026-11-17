import re
import uuid
from typing import List, Dict, Any


class HindiGrammarRules:
    """
    Grammar engine evaluating Hindi syntactic structures:
    - Subject-Verb gender agreement (लिंग सामंजस्य)
    - Subject-Verb number agreement (वचन सामंजस्य)
    - Honorific agreement (आदरार्थक बहुवचन)
    """

    RULES = [
        # 1. Masculine subject with feminine verb: "लड़का लिख रही है" -> "लड़का लिख रहा है"
        {
            "pattern": re.compile(r"(?:^|\s)(लड़का|छात्र|लेखक|वैज्ञानिक|पुरुष)\s+(जा|खा|लिख|पढ़|खेल|कर)\s+रही\s+है(?=$|\s|[।,\.\?!])"),
            "ruleId": "HI_GENDER_VERB_MASC",
            "message": "लिंग अशुद्धि (Gender Disagreement): पुल्लिंग कर्ता के साथ स्त्रीलिंग क्रिया का प्रयोग हुआ है।",
            "repl_func": lambda m: f"{m.group(1)} {m.group(2)} रहा है",
            "type": "agreement",
        },
        # 2. Feminine subject with masculine verb: "लड़की जा रहा है" -> "लड़की जा रही है"
        {
            "pattern": re.compile(r"(?:^|\s)(लड़की|छात्रा|लेखिका|महिला)\s+(जा|खा|लिख|पढ़|खेल|कर)\s+रहा\s+है(?=$|\s|[।,\.\?!])"),
            "ruleId": "HI_GENDER_VERB_FEM",
            "message": "लिंग अशुद्धि (Gender Disagreement): स्त्रीलिंग कर्ता के साथ पुल्लिंग क्रिया का प्रयोग हुआ है।",
            "repl_func": lambda m: f"{m.group(1)} {m.group(2)} रही है",
            "type": "agreement",
        },
        # 3. Plural subject with singular verb: "लड़के पढ़ता है" -> "लड़के पढ़ते हैं"
        {
            "pattern": re.compile(r"(?:^|\s)(लड़के|छात्रगण|विद्यार्थीगण|लोग)\s+(जाता|खाता|लिखता|पढ़ता|खेलता|करता)\s+है(?=$|\s|[।,\.\?!])"),
            "ruleId": "HI_NUMBER_VERB_PLURAL",
            "message": "वचन अशुद्धि (Number Disagreement): बहुवचन कर्ता के साथ एकवचन क्रिया का प्रयोग हुआ है।",
            "repl_func": lambda m: f"{m.group(1)} {m.group(2).replace('ता', 'ते')} हैं",
            "type": "agreement",
        },
        # 4. Honorific singular with non-honorific singular verb: "गांधीजी ... था" -> "थे"
        {
            "pattern": re.compile(r"(?:^|\s)([A-Za-z\u0900-\u097F]+जी|गुरुजी|पिताजी|माताजी|आचार्यजी)\s+(.*?)\bथा(?=$|\s|[।,\.\?!])"),
            "ruleId": "HI_HONORIFIC_PLURAL",
            "message": "आदरार्थक अशुद्धि (Honorific Agreement): आदरणीय व्यक्ति के लिए आदरार्थक बहुवचन 'थे' का प्रयोग होना चाहिए।",
            "repl_func": lambda m: f"{m.group(1)} {m.group(2)}थे",
            "type": "grammar",
        },
    ]

    def check(self, text: str) -> List[Dict[str, Any]]:
        issues: List[Dict[str, Any]] = []

        for rule in self.RULES:
            pattern = rule["pattern"]
            for match in pattern.finditer(text):
                offset = match.start()
                # adjust offset if match starts with whitespace
                matched_str = match.group(0)
                if matched_str.startswith(" "):
                    offset += 1
                    matched_str = matched_str[1:]
                length = len(matched_str)
                replacement = rule["repl_func"](match)

                issues.append({
                    "id": f"gr_hi_{uuid.uuid4().hex[:8]}",
                    "message": rule["message"],
                    "shortMessage": "व्याकरण अशुद्धि",
                    "offset": offset,
                    "length": length,
                    "type": rule["type"],
                    "severity": "error",
                    "ruleId": rule["ruleId"],
                    "replacements": [replacement],
                    "context": {
                        "text": text[max(0, offset - 15):min(len(text), offset + length + 15)],
                        "offset": offset,
                        "length": length,
                    },
                    "language": "hi",
                })

        return issues
