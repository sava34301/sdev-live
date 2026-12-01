import type { Lang } from '../../i18n';
import type { JNode, TokenClass } from '../../sdev/types';

type Both = { bg: string; en: string };

export const TOKEN_EXPLAIN: Record<TokenClass, Both> = {
  KEYWORD: { bg: 'Ключова дума — запазена дума на езика, като forge или speak. Казва на компилатора какво искаш да направиш.', en: 'Keyword — a reserved word such as forge or yield. It tells the compiler what you want to do.' },
  NAME: { bg: 'Име — на променлива или функция. Ти го избираш.', en: 'Name — of a variable or a function. You choose it.' },
  STRING: { bg: 'Текст (низ) — всичко между кавичките остава точно както е написано.', en: 'Text (a string) — everything between the quotes stays exactly as written.' },
  NUMBER: { bg: 'Число — стойност, с която може да се смята.', en: 'Number — a value you can calculate with.' },
  OPERATOR: { bg: 'Оператор — действие между две стойности: +, -, *, <= …', en: 'Operator — an action between two values: +, -, *, <= …' },
  PUNCT: { bg: 'Пунктуация — скоби и знаци като :: и ;;, които отбелязват началото и края на блок.', en: 'Punctuation — brackets and marks like :: and ;; that open and close a block.' },
};

export const NODE_EXPLAIN: Record<JNode['kind'], Both> = {
  root: { bg: 'Корен — цялата програма. Всичко останало са негови клони.', en: 'Root — the whole program. Everything else is a branch of it.' },
  stmt: { bg: 'Команда — едно действие на програмата, например създаване на променлива.', en: 'Statement — one action of the program, such as creating a variable.' },
  func: { bg: 'Функция — именуван блок код, който може да се извиква отново и отново.', en: 'Function — a named block of code you can call again and again.' },
  op: { bg: 'Операция — първо се изчисляват двата клона под нея, после самата операция. Затова * е по-долу от +.', en: 'Operation — first both branches below it are computed, then the operation itself. That is why * sits below +.' },
  call: { bg: 'Извикване — първият клон е функцията, останалите са аргументите ѝ.', en: 'Call — the first branch is the function, the others are its arguments.' },
  lit: { bg: 'Стойност — число, текст или списък, записани направо в кода. Листо на дървото.', en: 'Value — a number, text or list written directly in the code. A leaf of the tree.' },
  name: { bg: 'Име — при изпълнение на негово място застава стойността, която то пази.', en: 'Name — when the program runs, the value it holds takes its place.' },
};

export const OP_EXPLAIN: Record<string, Both> = {
  PUSH_NUM: { bg: 'Слага число на върха на стека.', en: 'Puts a number on top of the stack.' },
  PUSH_STR: { bg: 'Слага текст на върха на стека.', en: 'Puts a piece of text on top of the stack.' },
  LOAD: { bg: 'Взима стойността на име и я слага на стека.', en: 'Looks up a name and puts its value on the stack.' },
  DEFINE: { bg: 'Взима стойността от стека и я записва в нова променлива.', en: 'Takes the value off the stack and stores it in a new variable.' },
  STORE: { bg: 'Записва нова стойност в съществуваща променлива.', en: 'Stores a new value in an existing variable.' },
  ADD: { bg: 'Маха две стойности от стека и слага сбора им.', en: 'Takes two values off the stack and puts back their sum.' },
  MUL: { bg: 'Маха две стойности от стека и слага произведението им.', en: 'Takes two values off the stack and puts back their product.' },
  CALL: { bg: 'Извиква функция с аргументите от стека.', en: 'Calls a function with the arguments on the stack.' },
  RETURN: { bg: 'Връща резултата от функцията към мястото, от което е извикана.', en: 'Returns the function’s result to where it was called from.' },
  MAKE_FUNC: { bg: 'Създава функцията от готовия ѝ код.', en: 'Creates the function from its compiled code.' },
  POP: { bg: 'Изхвърля стойността от върха на стека.', en: 'Throws away the value on top of the stack.' },
  HALT: { bg: 'Край на програмата.', en: 'End of the program.' },
};

export const pickBoth = (b: Both | undefined, lang: Lang) => (b ? b[lang] : '');
