// Built-in word and grammar lists for the games (ported from the Spring Boot version).

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

/** One word per line: "word = meaning". */
export const WORD_LIST: Record<string, string> = {
  A1: `apple = a round fruit with red or green skin
house = a building where a family lives
water = the clear liquid that we drink
school = a place where children learn
friend = a person you like and know well
breakfast = the first meal of the day
chair = a seat for one person, with a back
window = glass in a wall that lets in light
family = parents and their children
morning = the early part of the day
teacher = a person who gives lessons
happy = feeling good and pleased
book = pages with writing, held together
rain = drops of water falling from the sky
mother = a female parent
small = not big
bread = a food made from flour and baked
night = the dark part of the day
swim = to move through water using your body
yellow = the colour of a banana`,
  A2: `airport = a place where planes arrive and leave
holiday = a time away from work or school
weather = how hot, cold, wet or dry it is outside
kitchen = a room where food is cooked
expensive = costing a lot of money
borrow = to take something and give it back later
ticket = a paper that lets you travel or enter
island = land with water all around it
hungry = wanting to eat
careful = paying attention to avoid mistakes
museum = a building that shows old or important objects
invite = to ask someone to come to an event
neighbour = a person who lives next to you
dangerous = able to hurt or harm you
message = words sent to another person
journey = travelling from one place to another
healthy = not ill; good for your body
remember = to keep something in your mind
village = a very small town in the country
quiet = making very little noise`,
  B1: `achieve = to succeed in doing something after effort
environment = the natural world around us
confident = sure about your own abilities
advice = an opinion about what someone should do
compare = to see how things are similar or different
opportunity = a chance to do something good
improve = to become or make something better
customer = a person who buys goods or services
decision = a choice made after thinking
experience = knowledge gained by doing things
knowledge = what you know and understand
pollution = harmful things in air, water or land
recommend = to say that something is good to try
schedule = a plan showing times for activities
volunteer = a person who works without being paid
culture = the customs and arts of a society
avoid = to keep away from something
increase = to become larger in number or amount
generous = happy to give more than expected
curious = wanting to know or learn something`,
  B2: `accurate = correct and exact in every detail
consequence = a result of an action
deadline = the latest time to finish something
efficient = working well without wasting time
flexible = able to change easily
hesitate = to pause because you are unsure
investigate = to search carefully for the facts
negotiate = to talk in order to reach an agreement
obstacle = something that blocks your way
persuade = to make someone agree by giving reasons
reluctant = not willing to do something
sustainable = able to continue without harming nature
thorough = done with great care and completely
valuable = worth a lot or very useful
witness = a person who sees an event happen
abandon = to leave and never come back to
diverse = very different from each other
emphasise = to give special importance to something
genuine = real and not fake
priority = the thing that matters most now`,
  C1: `ambiguous = having more than one possible meaning
coherent = logical and easy to follow
deteriorate = to become gradually worse
elaborate = very detailed and complicated
feasible = possible to do successfully
inevitable = certain to happen
meticulous = extremely careful about small details
notorious = famous for something bad
profound = very deep or strong in effect
resilient = able to recover quickly from trouble
scrutinise = to examine very closely
tentative = not yet certain or final
ubiquitous = seeming to be everywhere
versatile = able to be used in many ways
alleviate = to make pain or a problem less severe
concise = short and clear
discrepancy = a difference between things that should match
eloquent = speaking or writing beautifully and clearly
pragmatic = dealing with problems in a practical way
undermine = to weaken something gradually`,
  C2: `ephemeral = lasting for a very short time
obfuscate = to make something deliberately unclear
perfunctory = done with little care or interest
quintessential = the most typical example of something
recalcitrant = stubbornly refusing to obey
sycophant = a person who flatters to gain advantage
magnanimous = kind and forgiving towards a rival
obsequious = too eager to please and serve
iconoclast = a person who attacks accepted beliefs
insidious = causing harm slowly and secretly
laconic = using very few words
mellifluous = sweet and smooth to hear
parsimonious = very unwilling to spend money
capricious = changing suddenly without reason
equanimity = calmness in a difficult situation
fastidious = very hard to please about details
gregarious = enjoying the company of others
nascent = just beginning to exist
soporific = causing sleepiness
vociferous = expressing opinions loudly and forcefully`,
};

/** One sentence per line: "She {go>goes|going|gone} home. # why"; the first choice after > is the right one. */
export const PUZZLE_LIST: Record<string, string> = {
  A1: `She {go>goes|going|gone} to school every day. # With he, she or it, the verb takes -s.
I {is>am|are|be} a student. # Use "am" with I.
They {has>have|having|haves} two cats. # Use "have" with they.
There {is>are|am|be} three books on the table. # Use "are" with plural nouns.
He can {swims>swim|swimming|swam} very well. # After "can", use the base verb.
This is {a>an|two|some} apple. # Use "an" before a vowel sound.
We {was>were|is|am} at home yesterday. # Use "were" with we.
My father {don't>doesn't|isn't|aren't} like coffee. # Use "doesn't" with he, she or it.
Look at {that>those|this|it} birds over there. # "Birds" is plural, so use "those".
I have two {childs>children|childrens|child} at home. # The plural of "child" is "children".`,
  A2: `I {buyed>bought|buy|buying} a new phone last week. # The past of "buy" is "bought".
Anna is {taller>the tallest|tall|more tall} girl in the class. # Use the superlative for one of a group.
We have lived here {since>for|during|from} five years. # Use "for" with a length of time.
He is {more old>older|oldest|more older} than me. # Short adjectives take -er.
There isn't {some>any|no|a few of} milk in the fridge. # Use "any" in negative sentences.
I am {interesting>interested|interest|interests} in music. # People are "interested"; things are "interesting".
Did you {saw>see|seen|seeing} the film last night? # After "did", use the base verb.
You must {to wear>wear|wearing|wore} a helmet. # "Must" is followed by the base verb.
She enjoys {to cook>cooking|cook|cooked} for her friends. # "Enjoy" is followed by -ing.
How {many>much|lot|few} money do you need? # "Money" cannot be counted, so use "much".`,
  B1: `If it rains, we {would stay>will stay|stayed|had stayed} at home. # First conditional: if + present, will + verb.
I have {saw>seen|see|seeing} that film twice. # The present perfect uses the past participle.
He asked me where {did I live>I lived|do I live|am I live}. # Reported questions use statement word order.
The letter was {wrote>written|write|writing} by my uncle. # The passive needs the past participle.
She is used to {get>getting|got|gets} up early. # "Be used to" is followed by -ing.
I look forward to {hear>hearing|heard|hears} from you. # "Look forward to" is followed by -ing.
The man {which>who|whose|whom he} lives next door is a doctor. # Use "who" for people.
We {are knowing>have known|know|are known} each other for years. # "Know" is not used in the continuous; use the present perfect with "for".
You should {do>make|take|have} an effort to practise daily. # The phrase is "make an effort".
The match continued despite {of the>the|from the|to the} rain. # "Despite" is not followed by "of".`,
  B2: `If I {would have known>had known|have known|knew had}, I would have helped. # Third conditional: if + past perfect.
I wish I {can>could|will|am able} speak Italian. # After "wish", move the tense back.
She suggested {to go>going|go to|went} by train. # "Suggest" is followed by -ing.
By next June, I {will have finish>will have finished|will having finished|will had finished} my degree. # The future perfect is "will have" + past participle.
He denied {to take>taking|take|took} the money. # "Deny" is followed by -ing.
Hardly {I had>had I|I have|did I had} sat down when the phone rang. # "Hardly" at the start causes inversion.
The number of visitors {have>has|are|were} risen sharply. # "The number of" takes a singular verb.
I'd rather you {don't>didn't|won't|aren't} smoke in here. # "Would rather you" takes the past.
Sadly, he has {few>little|a few|many} patience with beginners. # "Patience" cannot be counted, so use "little", not "few".
It's high time we {leave>left|will leave|are leave}. # "It's high time" takes the past.`,
  C1: `Not only {he was>was he|he did|did he be} late, but he also forgot the files. # "Not only" at the start causes inversion.
Had it not been for your help, I {will have>would have|had|am} failed. # An inverted third conditional takes "would have".
The more you practise, {more>the more|most|the most} confident you become. # The pattern is "the more ..., the more ...".
She is one of those people who {is>are|am|be} never late. # "Who" refers to the plural "people".
No sooner had we arrived {when>than|then|that} it began to snow. # "No sooner" is followed by "than".
The proposal, along with its appendices, {were>was|are|have been} approved. # The subject "proposal" is singular.
Little {we knew>did we know|we did know|knew we of} what was coming. # "Little" at the start causes inversion.
He objects to {be>being|been|have} treated like a child. # "Object to" is followed by -ing.
Under no circumstances {you should>should you|you must|you can} share your password. # Negative openings cause inversion.
The results were {such>so|very|too much} surprising that we repeated the test. # Use "so" before an adjective.`,
  C2: `Were it not {of>for|from|by} her insight, the project would have collapsed. # The phrase is "were it not for".
So great {did>was|were|had} the noise that nobody could think. # "So + adjective" at the start causes inversion of "be".
He behaves as though he {will own>owned|owning|own} the place. # An unreal comparison takes the past.
Far {be me>be it|is it|it be} from me to criticise your methods. # The fixed phrase is "far be it from me".
Try as he {may have>might|must|ought}, he could not open the safe. # The pattern is "try as he might".
The findings {suggests>suggest|suggesting|is suggesting} a clear trend. # "Findings" is plural.
She is {adverse>averse|adversary|aversion} to taking unnecessary risks. # "Averse to" means unwilling; "adverse" means harmful.
The new rules will {effect>affect|effective|affection} thousands of tenants. # "Affect" is the verb; "effect" is usually the noun.
His argument rests on a {mute>moot|muted|mutual} point. # The expression is "a moot point".
Drivers who {flaunt>flout|float|flourish} the speed limit will be fined. # "Flout" means disobey; "flaunt" means show off.`,
};
