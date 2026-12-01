// The two programs from slide 7 ("Една идея, два езика").
export const EXAMPLES = [
  {
    file: 'main.sdev',
    code: 'conjure greet(who) ::\n  yield "Hello, " + who + "!"\n;;\nforge team be ["Ada", "Linus"]\niterate name through team ::\n  speak(greet(name))\n;;\n',
  },
  {
    file: 'hello-bulgarian.sdev',
    code: 'извикай scale(x) ::\n  върни x * 2\n;;\nизкова n бъде 1\nцикъл n <= 3 ::\n  кажи("Step " + n + " → " + scale(n))\n  n бъде n + 1\n;;\n',
  },
];
