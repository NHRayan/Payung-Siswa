// Author: Nahid Hasan Rayan (NHR)
// Words to keep going: 80 short quotes for the Home dashboard, each with the person or tradition it
// comes from. Chosen for students far from home: learning, patience, effort, failure and starting
// again. Well-known misattributions (the "Einstein" and "Mandela" lines that they never said) are
// left out on purpose; where a saying belongs to no one person, it is credited as a proverb.

export interface Quote { text: string; by: string; note?: string }

export const QUOTES: Quote[] = [
  { text: 'Education is the most powerful weapon which you can use to change the world.', by: 'Nelson Mandela' },
  { text: 'Education is the passport to the future, for tomorrow belongs to those who prepare for it today.', by: 'Malcolm X' },
  { text: 'One child, one teacher, one book, one pen can change the world.', by: 'Malala Yousafzai' },
  { text: 'The beautiful thing about learning is that nobody can take it away from you.', by: 'B.B. King' },
  { text: 'Knowledge is power. Information is liberating. Education is the premise of progress, in every society, in every family.', by: 'Kofi Annan' },
  { text: 'A journey of a thousand miles begins with a single step.', by: 'Laozi', note: 'Tao Te Ching' },
  { text: 'He who knows others is wise; he who knows himself is enlightened.', by: 'Laozi', note: 'Tao Te Ching' },
  { text: 'Learning without thought is labour lost; thought without learning is perilous.', by: 'Confucius', note: 'Analects' },
  { text: 'Is it not pleasant to learn with a constant perseverance and application?', by: 'Confucius', note: 'Analects' },
  { text: 'When we see men of worth, we should think of equalling them.', by: 'Confucius', note: 'Analects' },
  { text: 'Fall seven times, stand up eight.', by: 'Japanese proverb' },
  { text: 'Even dust, if piled up, becomes a mountain.', by: 'Japanese proverb' },
  { text: 'Little by little, a hill is made. (Sedikit-sedikit, lama-lama jadi bukit.)', by: 'Malay proverb' },
  { text: 'Where there is a will, there is a way. (Di mana ada kemahuan, di situ ada jalan.)', by: 'Malay proverb' },
  { text: 'Heavy burdens are carried together, light ones are shared. (Berat sama dipikul, ringan sama dijinjing.)', by: 'Malay proverb' },
  { text: 'If you want it, you find a thousand ways; if not, a thousand excuses. (Hendak seribu daya, tak hendak seribu dalih.)', by: 'Malay proverb' },
  { text: 'The man who moves a mountain begins by carrying away small stones.', by: 'Chinese proverb' },
  { text: 'Be not afraid of growing slowly; be afraid only of standing still.', by: 'Chinese proverb' },
  { text: 'Teachers open the door, but you must enter by yourself.', by: 'Chinese proverb' },
  { text: 'Learning is a treasure that will follow its owner everywhere.', by: 'Chinese proverb' },
  { text: 'If you want to go fast, go alone. If you want to go far, go together.', by: 'African proverb' },
  { text: 'He who wants honey must bear the sting of the bees.', by: 'Arabic proverb' },
  { text: 'You can not cross the sea merely by standing and staring at the water.', by: 'Rabindranath Tagore', note: 'Stray Birds' },
  { text: 'Let me not pray to be sheltered from dangers, but to be fearless in facing them.', by: 'Rabindranath Tagore', note: 'Fruit-Gathering' },
  { text: 'Work is love made visible.', by: 'Kahlil Gibran', note: 'The Prophet' },
  { text: 'Strength does not come from physical capacity. It comes from an indomitable will.', by: 'Mahatma Gandhi' },
  { text: 'Knowing is not enough; we must apply. Willing is not enough; we must do.', by: 'Johann Wolfgang von Goethe' },
  { text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', by: 'Will Durant', note: 'summarising Aristotle' },
  { text: 'Well begun is half done.', by: 'Aristotle' },
  { text: 'The beginning is the most important part of the work.', by: 'Plato', note: 'The Republic' },
  { text: 'While we teach, we learn.', by: 'Seneca' },
  { text: 'It is not because things are difficult that we do not dare; it is because we do not dare that they are difficult.', by: 'Seneca' },
  { text: 'No great thing is created suddenly.', by: 'Epictetus' },
  { text: 'If I have seen further it is by standing on the shoulders of giants.', by: 'Isaac Newton' },
  { text: 'Chance favours only the prepared mind.', by: 'Louis Pasteur' },
  { text: 'Genius is one percent inspiration and ninety-nine percent perspiration.', by: 'Thomas Edison' },
  { text: 'Life is like riding a bicycle. To keep your balance you must keep moving.', by: 'Albert Einstein', note: 'letter to his son Eduard' },
  { text: 'The important thing is not to stop questioning. Curiosity has its own reason for existing.', by: 'Albert Einstein' },
  { text: 'Try not to become a man of success, but rather try to become a man of value.', by: 'Albert Einstein' },
  { text: 'Life is not easy for any of us. But what of that? We must have perseverance and above all confidence in ourselves.', by: 'Marie Curie' },
  { text: 'I am still learning.', by: 'Michelangelo', note: 'Ancora imparo' },
  { text: 'Learning is not attained by chance, it must be sought for with ardour and attended to with diligence.', by: 'Abigail Adams' },
  { text: "A man's mind, once stretched by a new idea, never regains its original dimensions.", by: 'Oliver Wendell Holmes Sr.' },
  { text: 'Our greatest glory is not in never falling, but in rising every time we fall.', by: 'Oliver Goldsmith' },
  { text: 'Well done is better than well said.', by: 'Benjamin Franklin' },
  { text: 'Lost time is never found again.', by: 'Benjamin Franklin' },
  { text: 'Either write something worth reading or do something worth writing.', by: 'Benjamin Franklin' },
  { text: 'Nothing great was ever achieved without enthusiasm.', by: 'Ralph Waldo Emerson' },
  { text: 'Do what you can, with what you have, where you are.', by: 'Theodore Roosevelt', note: 'quoting Squire Bill Widener' },
  { text: 'Nothing in the world is worth having or worth doing unless it means effort, pain, difficulty.', by: 'Theodore Roosevelt' },
  { text: 'You must do the thing you think you cannot do.', by: 'Eleanor Roosevelt' },
  { text: 'Success is to be measured not so much by the position that one has reached in life as by the obstacles which he has overcome.', by: 'Booker T. Washington' },
  { text: 'Optimism is the faith that leads to achievement. Nothing can be done without hope and confidence.', by: 'Helen Keller' },
  { text: 'Alone we can do so little; together we can do so much.', by: 'Helen Keller' },
  { text: "If you can't fly then run, if you can't run then walk, if you can't walk then crawl, but whatever you do you have to keep moving forward.", by: 'Martin Luther King Jr.' },
  { text: 'Intelligence plus character: that is the goal of true education.', by: 'Martin Luther King Jr.' },
  { text: 'There are no secrets to success. It is the result of preparation, hard work, and learning from failure.', by: 'Colin Powell' },
  { text: 'The only way to do great work is to love what you do.', by: 'Steve Jobs', note: 'Stanford, 2005' },
  { text: "You can't connect the dots looking forward; you can only connect them looking backwards.", by: 'Steve Jobs', note: 'Stanford, 2005' },
  { text: 'It is impossible to live without failing at something, unless you live so cautiously that you might as well not have lived at all.', by: 'J.K. Rowling', note: 'Harvard, 2008' },
  { text: 'Rock bottom became the solid foundation on which I rebuilt my life.', by: 'J.K. Rowling', note: 'Harvard, 2008' },
  { text: "I can accept failure, everyone fails at something. But I can't accept not trying.", by: 'Michael Jordan' },
  { text: "I've failed over and over and over again in my life. And that is why I succeed.", by: 'Michael Jordan' },
  { text: "You miss 100% of the shots you don't take.", by: 'Wayne Gretzky' },
  { text: 'Hard work beats talent when talent doesn’t work hard.', by: 'Tim Notke' },
  { text: 'Do not let what you cannot do interfere with what you can do.', by: 'John Wooden' },
  { text: "Be quick, but don't hurry.", by: 'John Wooden' },
  { text: 'Success is a journey, not a destination. The doing is often more important than the outcome.', by: 'Arthur Ashe' },
  { text: 'Champions keep playing until they get it right.', by: 'Billie Jean King' },
  { text: 'Success is no accident. It is hard work, perseverance, learning, studying, sacrifice and most of all, love of what you are doing.', by: 'Pelé' },
  { text: 'Discipline is the bridge between goals and accomplishment.', by: 'Jim Rohn' },
  { text: "You don't have to be great to start, but you have to start to be great.", by: 'Zig Ziglar' },
  { text: 'Never be limited by other people’s limited imaginations.', by: 'Mae Jemison' },
  { text: 'Like what you do, and then you will do your best.', by: 'Katherine Johnson' },
  { text: "The most dangerous phrase in the language is, 'We've always done it this way.'", by: 'Grace Hopper' },
  { text: 'Talk is cheap. Show me the code.', by: 'Linus Torvalds' },
  { text: 'The best way to predict the future is to invent it.', by: 'Alan Kay' },
  { text: 'Never underestimate the power of dreams and the influence of the human spirit.', by: 'Wilma Rudolph' },
  { text: 'The most difficult thing is the decision to act, the rest is merely tenacity.', by: 'Amelia Earhart' },
  { text: 'Doing the best at this moment puts you in the best place for the next moment.', by: 'Oprah Winfrey' },
]

/** A fresh order every visit, never starting with the quote shown last time. */
export function shuffledQuotes(seed: number, lastText: string | null): Quote[] {
  const out = [...QUOTES]
  let s = seed >>> 0 || 1
  const rand = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296 }
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  if (lastText && out[0]?.text === lastText) out.push(out.shift()!)
  return out
}
