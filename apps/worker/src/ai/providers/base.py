from abc import ABC, abstractmethod
from typing import Dict, Any, Tuple


class BaseLLMProvider(ABC):
    def __init__(self, model_name: str):
        self.model_name = model_name

    @abstractmethod
    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 2048,
        temperature: float = 0.2
    ) -> Tuple[str, int, int]:
        """
        Executes generation.
        Returns: (output_text, prompt_tokens, completion_tokens)
        """
        pass
