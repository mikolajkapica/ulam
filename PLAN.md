# FLOW:

1. User drops a problem sheet file into the webpage.
2. From the file, we

- extract problems using an LLM
- solve them using an LLM

3. We show user the problems.

- they can be in the state: processed, normal, solved

4. User can click on a problem to see more details.
5. In the problem details, we show:

- the problem statement
- user can write their solution
- user can check their solution
- user can generate hints
- hints should be generated step by step until solved

6. After solving a problem user is asked for:

- what things they should remember from this problem: this is saved to make sure to include it in flashcards
- how difficult the problem was: easy, medium, hard

Implementation details:

- This is a sveltekit app
- LLM responses should be presented using marked with marked-katex
- File upload should be done using src/lib/components/ui/file-drop-zone

You are building version v1. There is already quite a lot of code written for version 0. Files are under /v0. Use it as reference but do not copy-paste. Write new code for v1.
