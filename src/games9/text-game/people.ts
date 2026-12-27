// Everybody who can text you, and everything they say.
// Each text has one good reply (2 stars) and two bad ones (1 star each).
// Keep texts under 80 letters and replies under 48, so they fit on the phone.

export interface Look {
  name: string;
  color: string;
  /** What's on their head, made of text, like everything else. */
  hat: string;
  home: number;
  /** You never see them. Their texts just come out of the dark. */
  unseen?: boolean;
}

export const people = {
  dot: { name: "Dot", color: "#ffd75e", hat: "", home: 640 },
  max: { name: "Max", color: "#7fc8ff", hat: "_n_", home: 1230 },
  zoe: { name: "Zoe", color: "#ff9fd0", hat: "8", home: 1690 },
  gran: { name: "Grandma", color: "#d9c2ff", hat: "@@@", home: 960 },
  king: { name: "King Kevin", color: "#ffb35c", hat: "WWW", home: 2230 },
  bot: { name: "Beep", color: "#9ff0d0", hat: "!", home: 260 },
  xam: { name: "xaM", color: "#ff7a3c", hat: "", home: 0, unseen: true },
} satisfies Record<string, Look>;

export type PersonId = keyof typeof people;

export interface Reply {
  text: string;
  back: string;
  /** Instead of the usual 2 or 1. */
  stars?: number;
}

export interface Chat {
  id: string;
  from: PersonId;
  text: string;
  /** Comes before all the other chats. */
  first?: boolean;
  /** You have to play this level before you can reply. The buffed one only comes after you beat the normal one. */
  level?: "normal" | "buffed" | "challenge";
  /** Only after you've beaten The Challenge. */
  prize?: boolean;
  good: Reply;
  bad: [Reply, Reply];
}

/** Stands for the Phobos 92 emoji, the only thing in the game that's a picture (Oscar's pick). */
export const PHOBOS = "\uE092";

export const chats: Chat[] = [
  {
    id: "xam-prize", from: "xam", first: true, prize: true,
    text: "you beat it. okay. you can make your own levels now. press [MY LEVELS]",
    good: { text: "THANK YOU xaM!!", back: "make one that even max cant beat" },
    bad: [{ text: "that was easy", back: "it was not. i was watching" }, { text: "where ARE you", back: "behind the clouds. or am i" }],
  },
  {
    id: "xam-challenge", from: "xam", level: "challenge",
    text: "hey. if you beat this challenge, ill allow you to make your own levels",
    good: { text: "hi xaM! cool level", back: "thank you. nobody ever says that" },
    bad: [{ text: "who are you??", back: "read my name backwards" }, { text: "max is that you", back: "max who. never heard of him" }],
  },
  {
    id: "max-level", from: "max", text: "i made a level! do you like it?", first: true, level: "normal",
    good: { text: "its SO good. totally not geometry dash", back: "RIGHT?? mine has letters. its different" },
    bad: [{ text: "this is just geometry dash", back: "no its NOT. its made of TEXT" }, { text: "oh i thought you said lever", back: "why would i make a LEVER" }],
  },
  {
    id: "max-buffed", from: "max", level: "buffed",
    text: "okay, i made a BUFFED version of the level. i want you to test it for me because im a noob",
    good: { text: "youre not a noob max", back: "im gonna cry. thank you" },
    bad: [{ text: "yeah you are a noob", back: "i KNOW. i just SAID that" }, { text: "that was too easy", back: "WHAT. HOW" }],
  },
  {
    id: "gran-emoji", from: "gran", text: PHOBOS,
    good: { text: "grandma! who is that??", back: "I pressed the funny button. Hee hee!" },
    bad: [{ text: "wrong number", back: "I know it is you, dear." }, { text: PHOBOS, back: "That costs 100 stars!", stars: -100 }],
  },
  {
    id: "max-phobos", from: "max", text: `PHOBOS. 92%. ${PHOBOS}`, first: true,
    good: { text: "NOOOOO im so sorry", back: `one more try ${PHOBOS}` },
    bad: [{ text: "whats a phobos", back: "...im going to go lie down" }, { text: "only 8% left, thats easy", back: "THEN YOU DO IT" }],
  },
  {
    id: "dot-drawing", from: "dot", text: "i drew a picture of you!! it took me all day",
    good: { text: "wow thank you! can i hang it up?", back: "YES!! ill draw you a frame too" },
    bad: [{ text: "why is my head an O", back: "...because your head IS an O" }, { text: "k", back: "k?? all day and i get a k??" }],
  },
  {
    id: "dot-sad", from: "dot", text: "i had a bad day today :(",
    good: { text: "im sorry. want to talk about it?", back: "yeah. thanks for asking :)" },
    bad: [{ text: "i had a great day lol", back: "oh. good for you i guess" }, { text: "ok bye", back: "oh. bye :(" }],
  },
  {
    id: "dot-joke", from: "dot", text: "knock knock",
    good: { text: "whos there?", back: "Dot. haha i dont have the rest yet" },
    bad: [{ text: "nobody is home", back: "but you just texted me" }, { text: "use the doorbell", back: "you ruined the joke!!" }],
  },
  {
    id: "dot-secret", from: "dot", text: "can you keep a secret?",
    good: { text: "yes. i wont tell anybody", back: "ok... im scared of the letter Q" },
    bad: [{ text: "no i tell everybody everything", back: "ok then never mind!" }, { text: "hold on let me get Max", back: "NO NOT MAX" }],
  },
  {
    id: "max-game", from: "max", text: "i lost my game 0 to 45",
    good: { text: "you still tried! want to practice?", back: "yes! 0 to 44 next time!" },
    bad: [{ text: "HAHAHA 45??", back: "wow. thanks a lot" }, { text: "i would have won", back: "you werent even there" }],
  },
  {
    id: "max-pizza", from: "max", text: "i have one slice of pizza left. do you want half?",
    good: { text: "yes please! thanks for sharing", back: "here you go: <  its the pointy half" },
    bad: [{ text: "i want the whole thing", back: "then you get zero things" }, { text: "i already ate it", back: "WAIT WHERE IS MY PIZZA" }],
  },
  {
    id: "max-hat", from: "max", text: "do you like my new hat? _n_",
    good: { text: "it looks great on you!", back: "thanks!! it was 3 letters long" },
    bad: [{ text: "is that a hat or a bug", back: "its a HAT. i think" }, { text: "i liked your head better", back: "my head is still under it!" }],
  },
  {
    id: "max-help", from: "max", text: "help! my backpack is stuck in a tree",
    good: { text: "on my way! ill bring a ladder |-|-|", back: "youre the best! hurry its windy" },
    bad: [{ text: "how did it get up there lol", back: "NOT the important part!!" }, { text: "sounds like a tree problem", back: "its a ME problem" }],
  },
  {
    id: "zoe-party", from: "zoe", text: "its my birthday saturday! can you come?",
    good: { text: "yes!! happy birthday! what can i bring?", back: "just you! and maybe balloons O~ O~" },
    bad: [{ text: "only if there is cake", back: "so you want cake, not me??" }, { text: "whats a saturday", back: "its the day youre missing my party" }],
  },
  {
    id: "zoe-song", from: "zoe", text: "i wrote a song. it goes la la la la la LA",
    good: { text: "i love the big LA at the end!", back: "THATS MY FAVORITE PART TOO" },
    bad: [{ text: "too many las", back: "there are SIX. its the right number" }, { text: "please stop", back: "fine. no more la" }],
  },
  {
    id: "zoe-sorry", from: "zoe", text: "i broke your pencil by accident. im really sorry",
    good: { text: "its ok! thanks for telling me", back: "phew!! ill get you a new one" },
    bad: [{ text: "THAT WAS MY BEST PENCIL", back: "i said sorry :(" }, { text: "im breaking all your pencils", back: "please dont!!" }],
  },
  {
    id: "zoe-cat", from: "zoe", text: "my cat sat on my phone and typed this: jjjjjjjk",
    good: { text: "tell your cat i say jjjjk back", back: "the cat is purring!!" },
    bad: [{ text: "your cat cant spell", back: "the cat heard that" }, { text: "stop texting me js", back: "it was the CAT" }],
  },
  {
    id: "gran-phone", from: "gran", text: "HELLO THIS IS GRANDMA HOW DO I TURN OFF CAPITALS",
    good: { text: "press the caps lock key, grandma!", back: "oh there we go. thank you sweetie" },
    bad: [{ text: "WHY ARE YOU YELLING", back: "I AM NOT YELLING THIS IS THE PHONE" }, { text: "google it", back: "WHO IS GOOGLE" }],
  },
  {
    id: "gran-sweater", from: "gran", text: "I knitted you a sweater. It has nine sleeves.",
    good: { text: "thank you! extra sleeves for my friends", back: "I knew you would understand!" },
    bad: [{ text: "i only have two arms", back: "Well, you could grow some more." }, { text: "can i have money instead", back: "Goodness gracious. No." }],
  },
  {
    id: "gran-cookies", from: "gran", text: "I made cookies. Will you come and visit me?",
    good: { text: "id love to! i miss you", back: "I miss you too! (:::) (:::) (:::)" },
    bad: [{ text: "just mail me the cookies", back: "Cookies do not go in envelopes, dear." }, { text: "im busy sitting down", back: "You can sit down at my house." }],
  },
  {
    id: "gran-lost", from: "gran", text: "I can't find my glasses anywhere!",
    good: { text: "did you check on top of your head?", back: "There they are! O-O You are so smart!" },
    bad: [{ text: "then how are you reading this", back: "I am squinting very hard." }, { text: "just buy 100 more", back: "And lose 101 glasses?" }],
  },
  {
    id: "king-throne", from: "king", text: "i am the king. bow to me",
    good: { text: "hello your highness! nice crown", back: "thank you. it is three Ws" },
    bad: [{ text: "king of what", back: "of... that sign over there" }, { text: "im the king now", back: "GUARDS! ...i dont have guards" }],
  },
  {
    id: "king-lonely", from: "king", text: "it is lonely being king. nobody plays with me",
    good: { text: "ill play with you! tag, youre it", back: "HOORAY! kings can run very fast" },
    bad: [{ text: "good, more toys for me", back: "that is not very royal" }, { text: "maybe be less bossy", back: "i COMMAND you to take that back" }],
  },
  {
    id: "king-dragon", from: "king", text: "there is a dragon in my castle!! ~~~~<:>",
    good: { text: "maybe its hungry. offer it a snack?", back: "it ate a sandwich. we are friends now" },
    bad: [{ text: "tell the dragon i said hi", back: "IT SAID HI BACK WITH FIRE" }, { text: "new castle, who dis", back: "this is no time for jokes!!" }],
  },
  {
    id: "king-knight", from: "king", text: "you have been a good friend. want to be a knight?",
    good: { text: "it would be an honor!", back: "i knight you Sir Text! --|===>" },
    bad: [{ text: "i go to bed at knight", back: "that joke hurt my crown" }, { text: "how much does it pay", back: "it pays in honor. and hay" }],
  },
  {
    id: "bot-hello", from: "bot", text: "BEEP BOOP. I AM A ROBOT. ARE YOU A ROBOT?",
    good: { text: "nope, but id like to be your friend", back: "FRIEND SAVED TO MEMORY. FOREVER." },
    bad: [{ text: "beep yourself", back: "I DO. EVERY MORNING." }, { text: "im turning you off", back: "PLEASE DO NOT. I AM WATCHING A SHOW." }],
  },
  {
    id: "bot-feelings", from: "bot", text: "WHAT IS A HUG? IT IS NOT IN MY MANUAL",
    good: { text: "its this: (>^_^)> here, have one", back: "OH. MY BATTERY FEELS WARM." },
    bad: [{ text: "robots dont get hugs", back: "SAD BEEP." }, { text: "read page 2", back: "PAGE 2 IS ABOUT TOASTERS." }],
  },
  {
    id: "bot-rain", from: "bot", text: "IT IS RAINING. I AM MADE OF METAL. PROBLEM.",
    good: { text: "hide under my umbrella!  ,-T-.", back: "RUST AVOIDED. THANK YOU, FRIEND." },
    bad: [{ text: "enjoy the shower", back: "BZZT. FZZT. I DID NOT." }, { text: "have you tried being wood", back: "I WILL NOW BE A TREE. ERROR." }],
  },
  {
    id: "bot-math", from: "bot", text: "I MADE A MISTAKE. I SAID 2 + 2 = FISH.",
    good: { text: "everybody makes mistakes! its 4", back: "THANK YOU. MY NEXT ANSWER IS NOT FISH." },
    bad: [{ text: "worst robot ever", back: "FISH ARE CRYING." }, { text: "no its 5", back: "NOW WE ARE BOTH WRONG." }],
  },
  {
    id: "max-dash", from: "max", text: "BRO. i died at 99% in geometry dash",
    good: { text: "NOOO so close! you got this next time", back: "ok. attempt 4,013. here i go [] __^__" },
    bad: [{ text: "just dont hit the spikes", back: "WOW why didnt i think of that" }, { text: "i beat it with my eyes closed", back: "no you did NOT" }],
  },
  {
    id: "bot-end", from: "bot", text: "BTW THE WORLD IS ENDING IN 5 SECONDS",
    good: { text: "quick, hold my hand!", back: "5 4 3 2 1... STILL HERE. NICE HAND." },
    bad: [{ text: "ok let me finish my snack", back: "THE SNACK WILL ALSO END." }, { text: "your clock is broken", back: "RUDE. BUT CORRECT." }],
  },
  {
    id: "zoe-uwu", from: "zoe", text: "uwu",
    good: { text: "owo", back: "YOU GET IT. uwu uwu uwu" },
    bad: [{ text: "is that a typo", back: "its a FACE" }, { text: "stop that", back: "...unu" }],
  },
  {
    id: "dot-bruh", from: "dot", text: "bruh",
    good: { text: "bruuuuuuh", back: "BRUUUUUUUUUUUUUH" },
    bad: [{ text: "good evening, Dot", back: "why are you talking like a letter" }, { text: "whats a bruh", back: "BRUH." }],
  },
  {
    id: "gran-keys", from: "gran", text: "qwertyuiopasdfghjklzxcvbnm",
    good: { text: "grandma, are you sitting on your phone?", back: "Oh! So THAT is where it went." },
    bad: [{ text: "i agree", back: "With what, dear?" }, { text: "asdfghjkl", back: "Bless you!" }],
  },
  {
    id: "king-dude", from: "king", text: "somebody called me dude today. ME. a KING",
    good: { text: "they meant KING dude", back: "king dude... i LOVE it. new crown time" },
    bad: [{ text: "ok dude", back: "THAT IS TWO DUDES IN ONE DAY" }, { text: "bruh", back: "is that worse?? it feels worse" }],
  },
];
