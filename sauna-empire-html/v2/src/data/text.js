// Player-facing words: guest motives, thoughts, review fragments and goals.

export const MOTIVES = {
  rest: { label: 'Rest & recovery', short: 'Rest', line: 'Wants a calm, slow visit.' },
  ritual: { label: 'Ritual & tradition', short: 'Ritual', line: 'Loves proper sauna culture and a good gus.' },
  social: { label: 'Time with friends', short: 'Social', line: 'Here for good company and good vibes.' },
  routine: { label: 'A quick routine', short: 'Routine', line: 'Pops in for an easy, regular session.' },
  premium: { label: 'Something special', short: 'Treat', line: 'Wants a memorable, premium experience.' },
};

export const ACTIVITY_WORDS = {
  arriving: 'On the way in',
  checkin: 'Checking in',
  changing: 'Changing',
  heat: 'Sweating in the sauna',
  gus: 'At a gus session',
  gusWait: 'Waiting for the gus to start',
  cool: 'Cooling off',
  dip: 'Swimming',
  rest: 'Relaxing',
  treat: 'Grabbing a snack',
  leaving: 'Heading home',
  walking: 'Walking',
  queue: 'Waiting in line',
};

// Short thoughts shown in bubbles and on the guest card.
export const THOUGHTS = {
  arrive: ['Can\'t wait to sweat.', 'Finally, sauna day!', 'I heard good things about this place.', 'Ahh, smell that wood smoke.'],
  gusSoon: ['Ooh, a gus is about to start!', 'Let\'s grab a good seat for the gus.'],
  gusGreat: ['That gus was incredible!', 'Goosebumps. Wow.', 'Best towel work ever.'],
  gusOk: ['Nice gus.', 'That was pleasant.'],
  gusBad: ['Hmm, that gus felt messy.', 'Not my kind of gus.'],
  hot: ['So hot. So good.', 'Breathe in, breathe out…'],
  cold: ['Brrrr!', 'Ice cold! I feel alive!', 'Aaaah!'],
  dip: ['The water is perfect!', 'Cold water, warm heart.'],
  rest: ['So relaxed right now.', 'I could stay here all day.', 'Zzz…'],
  treat: ['Mmm, that hits the spot.', 'Cold drink after the heat. Perfect.'],
  queue: ['This line is long…', 'Come on, come on…'],
  noCool: ['Where do I cool off?', 'I need cold water!'],
  noRest: ['Nowhere to sit down…'],
  crowded: ['It\'s so packed in there.'],
  dirty: ['Bit messy around here.'],
  pricey: ['Pricey for what it is.'],
  happyLeave: ['I\'ll be back!', 'What a lovely visit.'],
  sadLeave: ['Meh. Not coming back.', 'That could have been better.'],
};

// Review fragments. {p} = programme, {m} = master, {w} = lake/sea/harbour, {f} = facility, {price} = entry price.
export const REVIEW = {
  pos: {
    gus_great: ['{p} was pure magic.', '{p} gave me goosebumps.', '{m} absolutely nailed {p}.', 'Best gus I\'ve had in years: {p}.', 'The {p} gus is worth the trip alone.'],
    gus_good: ['Enjoyed the {p} gus.', 'Nice gus with {m}.', '{p} was a lovely session.'],
    natural_dip: ['Jumping into the {w} after the heat: perfect.', 'That swim in the {w} woke up every cell.', 'The cold {w} dip is unbeatable.'],
    cool: ['Great cold plunge.', 'The cold water was just right.', 'Loved the ice-cold tub.'],
    rest: ['Lovely spots to rest.', 'Dozed off on the deck. Bliss.', 'The {f} was so relaxing.'],
    social: ['Great vibes around the fire.', 'Met lovely people at the {f}.', 'Such a friendly crowd.'],
    premium: ['The {f} felt properly luxurious.', 'Little luxuries everywhere.'],
    atmosphere: ['What a beautiful place.', 'Gorgeous setting, so much character.', 'The lanterns at night are magical.'],
    value: ['Great value for the price.', 'Worth every krone.'],
    clean: ['Spotless and well kept.'],
    sauna: ['The {f} has such a good heat.', 'Really good sauna heat.'],
    treat: ['Great snacks after the heat.', 'The juice bar is a gem.'],
  },
  neg: {
    gus_bad: ['{p} felt a bit messy.', 'The {p} gus didn\'t land for me.', '{p} needs work.'],
    gus_full: ['The gus was full before I got in.', 'Missed the gus, no seats left.'],
    no_gus: ['Wish there was a proper gus.', 'Came for a gus, didn\'t catch one.'],
    queue_sauna: ['Had to wait ages for a sauna seat.', 'Not enough sauna space.'],
    queue_cool: ['The line to cool off was way too long.', 'One plunge for all of us? Queue city.'],
    no_cool: ['Nowhere proper to cool off after the heat.', 'Needed a cold plunge or a shower. Found nothing.'],
    no_rest: ['Nowhere to sit and relax.', 'Needed a place to rest between rounds.'],
    crowded: ['Way too crowded today.', 'Packed like sardines.'],
    pricey: ['A bit pricey for what you get.', '{price} felt steep.'],
    dirty: ['Could have been cleaner.', 'Wet towels everywhere.'],
    queue_entry: ['Long wait at the entrance.', 'Took forever to check in.'],
    bored: ['Not much to do besides the sauna.'],
  },
  verdict: {
    5: ['Perfect day.', 'Can\'t wait to come back!', '10/10.', 'My new favourite place.'],
    4: ['Really nice visit.', 'Will come again.', 'Lovely spot.'],
    3: ['It was okay.', 'Decent, but not special.', 'Fine for a quick sweat.'],
    2: ['Disappointing.', 'Expected more.'],
    1: ['Never again.', 'Not for me.'],
  },
};

// Milestones the player works through. Each has a check and a reward.
export const GOALS = [
  { id: 'build1', title: 'Build something new', hint: 'Open Build, pick anything and drag it into place. Paths grow by themselves.', reward: 1000 },
  { id: 'firstGus', title: 'Run your first gus', hint: 'Gus sessions run on a schedule. Open Gus to see when.', reward: 1000 },
  { id: 'guests25', title: 'Welcome 25 guests', hint: 'Guests arrive on their own. A good gus pulls in more.', reward: 1500 },
  { id: 'reviews5', title: 'Collect 5 reviews', hint: 'Happy guests write reviews. Check them in Business.', reward: 1500 },
  { id: 'develop1', title: 'Make a sauna your own', hint: 'Select a sauna, choose Develop, and build an extra stove or ritual station. Level 2 unlocks these branches.', reward: 2000 },
  { id: 'improveGus', title: 'Discover a Rare gus', hint: 'Make a new programme in Gus. Rare or better shows up after its first session.', reward: 3000 },
  { id: 'rating4', title: 'Reach a 4.0 star rating', hint: 'Fix what guests complain about in their reviews.', reward: 3000 },
  { id: 'team2', title: 'Hire a second team member', hint: 'Open Team › Hire. A host or a second gus master.', reward: 2000 },
  { id: 'profit5k', title: 'Make 5,000 kr profit in one day', hint: 'More guests, smart prices, a busy gus schedule.', reward: 4000 },
  { id: 'standing2', title: 'Become Well regarded', hint: 'Good reviews and happy guests spread the word.', reward: 6000 },
  { id: 'guests100', title: 'Host 100 guests in one day', hint: 'You need lockers (Changing House) and space for everyone.', reward: 8000 },
  { id: 'iconic', title: 'Discover an Iconic gus', hint: 'Every part of the programme should support one clear idea.', reward: 10000 },
  { id: 'standing3', title: 'Become a Local favourite', hint: 'Keep guests happy and keep growing. It lets you open a second sauna.', reward: 15000 },
  { id: 'annex1', title: 'Grow a twin-sauna retreat', hint: 'Develop a level 3 Tent, Pod or Cabin Sauna with a second matching sauna. Clear space beside it first.', reward: 5000 },
  { id: 'venue2', title: 'Open a second sauna', hint: 'Tap your sauna\'s name at the top left to see your empire.', reward: 20000 },
  { id: 'ultimate', title: 'Discover an Ultimate gus', hint: 'Six legendary programmes exist. The Gus Journal holds a hint for each.', reward: 25000 },
  { id: 'standing4', title: 'Become a Destination', hint: 'The best sauna anyone has heard of.', reward: 40000 },
  { id: 'venue3', title: 'Run three saunas', hint: 'A forest, a beach and a harbour? Each place has its own crowd.', reward: 50000 },
  { id: 'empire1m', title: 'Build an empire worth 1,000,000 kr', hint: 'Your cash plus what all your saunas are worth.', reward: 100000 },
];

export const HOURS = {
  early: { label: 'Early birds', open: 7, close: 19, line: '07:00 to 19:00. Morning routines and quiet days.' },
  standard: { label: 'Standard', open: 9, close: 21, line: '09:00 to 21:00. A balanced day.' },
  late: { label: 'Night owls', open: 11, close: 23, line: '11:00 to 23:00. After-work crowds and late, social evenings.' },
};

export const MARKETING = [
  { id: 'flyers', name: 'Flyers in town', cost: 900, days: 3, awareness: 4, boost: 1.12, line: 'A small bump in visitors for three days.' },
  { id: 'social', name: 'Social media push', cost: 3200, days: 4, awareness: 8, boost: 1.22, tilt: 'social', line: 'Reaches friend groups. More social guests.' },
  { id: 'magazine', name: 'Wellness magazine', cost: 7500, days: 6, awareness: 12, boost: 1.25, tilt: 'premium', line: 'Reaches people who pay for something special.' },
  { id: 'openday', name: 'Open day event', cost: 5000, days: 1, awareness: 10, boost: 1.9, line: 'One big, busy day. Make sure you have the space.' },
];
