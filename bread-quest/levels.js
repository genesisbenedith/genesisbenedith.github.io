/* The eight levels of Bread Quest. The Python is the program from the Substack post.
   «answer» marks a blank the player fills in. */
(function (root) {
const SETUP = `xp = 0  # your experience points

def level_up(points, achievement):
    """Celebrate a cleared level and add to your XP."""
    global xp
    xp = xp + points
    print(f"   ✨ +{points} XP · {achievement} · total: {xp} XP\\n")
`;
const LEVELS = [
{ name: 'The Pantry', idea: 'Variables', xp: 10, badge: 'Pantry Explorer',
  cook: "Mise en place! Tap the 8 things on our recipe. Two jars don't belong.",
  teach: 'You just put a name to every item on the shelf. In Python, a name that holds something is a **variable**. Words need quotes. Yes is `True`.',
  code: `flour_grams = «360»        # 3 cups of artisan bread flour
yeast_type = «"active dry"»
garlic_heads = 1         # one whole head of garlic
rosemary_sprigs = 3      # fresh rosemary
has_dutch_oven = «True»    # the castle where our bread will bake

print(f"   You open the pantry and find {flour_grams} g of flour, {yeast_type} yeast,")
print(f"   {garlic_heads} head of garlic, {rosemary_sprigs} sprigs of rosemary,")
print("   and your trusty Dutch oven.")
level_up(10, "Pantry Explorer")`,
  tokens: ['active dry', 'True', '360', 'yes', '"active dry"'],
  hints: ['How many grams of flour? That one is a plain number.', 'Words need quotes around them, or Python thinks they are variable names.', 'Python spells yes as True, with a capital T.'],
  quiz: { q: 'Which of these is a string?', a: ['360', '"rosemary"', 'True'], c: 1, why: 'Quotes make it a string, which is Python for text.' } },
{ name: "The Baker's Secret", idea: 'Functions and dictionaries', xp: 20, badge: 'Secret Recipe Unlocked',
  cook: 'Hold to pour the flour. Let go at 360 grams.',
  teach: 'Bakers write each ingredient as a percent of the flour. A **function** can do that math for any size loaf. The percents live in a **dictionary**, a labeled spice rack.',
  code: `bakers_percent = {
    "water": 98.6,   # almost the same weight as the flour (1 1/2 cups)
    "salt": 2.5,     # 1 1/2 tsp fine salt
    "sugar": 6.9,    # 2 tbsp sugar, a snack for the yeast
    "yeast": 0.6,    # 3/4 tsp active dry yeast
}

«def» build_recipe(flour, percents):
    recipe = {"flour": flour}
    for ingredient, percent in percents.items():
        recipe[ingredient] = round(flour * «percent» / 100)
    «return» recipe

recipe = build_recipe(flour_grams, bakers_percent)
for ingredient, grams in recipe.items():
    print(f"   🥄 {grams} g {ingredient}")
level_up(20, "Secret Recipe Unlocked")`,
  tokens: ['print', 'percent', 'def', 'garlic_heads', 'return'],
  hints: ['To define a function, Python uses a short word: def.', "We want flour times this ingredient's percent.", 'The function has to hand the finished recipe back. That word is return.'],
  quiz: { q: 'Salt is 2.5% of the flour. With 400 g of flour, how much salt?', a: ['2.5 g', '10 g', '25 g'], c: 1, why: '400 × 2.5 ÷ 100 = 10. Same function, bigger loaf.' } },
{ name: 'The Great Mix', idea: 'if / elif / else', xp: 20, badge: 'Shaggy Dough Achieved',
  cook: 'Hold the tap to warm the water. Let go between 100 and 115°F.',
  teach: "You checked the water and picked what to do: too cold, just right or too hot. Choosing a path is an **if / elif / else**.",
  code: `print("   Whisk the flour, sugar, yeast and salt together in a big bowl.")
water_temp_f = 110

«if» water_temp_f < 100:
    print("   🥶 Too cold. The yeast will stay sleepy. Warm it up.")
«elif» water_temp_f <= 115:
    print("   😊 Just right! Pour the warm water into the bowl and stir.")
    print("   A shaggy, sticky dough. No kneading. You're winning.")
«else»:
    print("   🔥 Too hot! Let the water cool so you don't hurt the yeast.")
level_up(20, "Shaggy Dough Achieved")`,
  tokens: ['else', 'while', 'elif', 'if', 'maybe'],
  hints: ['The first question always starts with if.', '"Otherwise, check this next" is squished into one word: elif.', 'When nothing above was true, Python falls to else.'],
  quiz: { q: 'Change water_temp_f to 130. What prints?', a: ['Too cold', 'Just right', 'Too hot'], c: 2, why: "130 isn't under 100 or up to 115, so Python lands on else." } },
{ name: 'The Long Rise', idea: 'while loops', xp: 30, badge: 'Patience Is a Skill',
  cook: 'Watch the dough. Tap when it reaches the dashed line: doubled!',
  teach: "You kept peeking until the dough doubled. When you don't know how many tries it takes, use a **while loop**: repeat while something is still true.",
  code: `dough_cups = 2.0
minutes = 0

«while» dough_cups «<» 4.0:            # keep going until it doubles
    minutes = minutes + «30»
    dough_cups = round(dough_cups * 1.15, 1)
    print(f"   ☕ {minutes} min: you peek under the towel... {dough_cups} cups")

print("   Doubled and bubbly. Time to shape.")
level_up(30, "Patience Is a Skill")`,
  tokens: ['>', '30', 'while', '<', 'if'],
  hints: ['We need the word that repeats, not the one that checks once.', 'Keep waiting while the dough is smaller than 4 cups.', 'We peek every half hour. How many minutes is that?'],
  quiz: { q: 'What if the dough_cups line inside the loop was missing?', a: ['The loop never ends', 'The dough doubles faster', 'Nothing changes'], c: 0, why: 'The dough would stay at 2 cups forever, so the loop would too.' } },
{ name: 'Roast the Garlic', idea: 'return values', xp: 20, badge: 'Garlic Alchemist',
  cook: 'Side quest! Swipe across the garlic to slice off its top.',
  teach: 'The oven took a garlic bulb and gave you something new back. Functions do that too, with **return**. Save what comes back in a variable.',
  code: `def roast_garlic(temp_f=400, minutes=40):
    print("   Slice the top off the bulb. Drizzle with olive oil.")
    print("   Tuck in 1 rosemary sprig and wrap it all in foil.")
    print(f"   Roast at {temp_f}°F for {minutes} minutes. The kitchen smells amazing.")
    print("   Cool it, toss the sprig, squeeze out the cloves and mash them.")
    «return» "mashed roasted garlic"

garlic = «roast_garlic()»
rosemary_sprigs = rosemary_sprigs «-» 1   # one sprig went into the foil
level_up(20, "Garlic Alchemist")`,
  tokens: ['+', 'return', 'roast_garlic', '-', 'roast_garlic()'],
  hints: ['The function needs to hand the garlic back.', 'The parentheses are what make a function actually run.', 'One sprig got used up, so we have fewer.'],
  quiz: { q: 'Without the return line, what would garlic hold?', a: ['The roasted garlic', 'None', '40'], c: 1, why: 'A function that returns nothing hands back None. Empty foil!' } },
{ name: 'Fold & Shape', idea: 'for loops', xp: 20, badge: 'Loaf Architect',
  cook: 'Drag across the dough to scatter the garlic and rosemary.',
  teach: 'You added each filling, then made each fold. When you know exactly what to repeat over, use a **for loop**. Tap the lines into order.',
  order: true,
  code: `fillings = [garlic, f"chopped rosemary from {rosemary_sprigs} sprigs"]

print("   Gently stretch the dough on a floured surface.")
for filling in fillings:
    print(f"   Scatter the {filling}.")

for fold in ["bottom third up", "top third down"]:
    print(f"   Fold the {fold}, like a letter.")
print("   Shape it into a round. No rolling pin needed.")
level_up(20, "Loaf Architect")`,
  mix: [3, 5, 0, 2, 4, 1],
  hints: ['Start with the list of fillings. The loop needs it to exist first.', 'Stretch the dough before anything goes on it.', 'Now open the loop over fillings.', 'The indented Scatter line lives inside the fillings loop.', 'Fillings are done. Open the loop over folds.', 'The indented Fold line lives inside the folds loop.'],
  quiz: { q: 'Add "olive oil" to the fillings list. How many Scatter lines print?', a: ['1', '2', '3'], c: 2, why: 'A for loop runs once for each item, and now there are three.' } },
{ name: 'Rest & Preheat', idea: 'and', xp: 10, badge: 'Perfect Timing',
  cook: 'Two timers! Tap each gauge while its needle is in the green.',
  teach: 'You needed the loaf rested and the pot hot. In Python, **and** means both sides have to be True.',
  code: `rest_minutes = 35        # rest seam-side down on parchment, 30 to 45 min
preheat_minutes = 30     # Dutch oven in a 450°F oven for 30 min

dough_rested = rest_minutes «>=» 30
oven_ready = preheat_minutes >= 30

if dough_rested «and» oven_ready:
    print("   The loaf is relaxed and the castle is hot. Let's go.")
    level_up(10, "Perfect Timing")`,
  tokens: ['or', '<', 'and', '>='],
  hints: ['We want 30 minutes or more: greater than or equal to.', "One out of two isn't enough. Both must be ready."],
  quiz: { q: 'dough_rested is True and oven_ready is False. Does the bread go in?', a: ['Yes', 'No, not yet'], c: 1, why: 'and needs both. A cold pot means a pale loaf.' } },
{ name: 'The Castle', idea: 'Loops, == and debugging', xp: 50, badge: 'Boss Defeated',
  cook: 'Boss level! Swipe 3 cuts across the loaf.',
  teach: 'The code has a **bug**. Run it, read the error, then tap the broken line.',
  bug: { line: 11, bad: 'if crust_color = "golden":', fixes: ['if crust_color == "golden":', 'if crust_color = golden:', 'if "crust_color" == "golden":'], c: 0,
    why: ['', 'Still one = sign, and now golden has no quotes.', 'With quotes, "crust_color" is just a word, and that word is not golden.'] },
  code: `bake_minutes = 42
lid_off_at = 12          # 30 min covered, then about 12 uncovered

for minutes_left in range(bake_minutes, 0, -1):
    if minutes_left == bake_minutes:
        print("   🔒 Lid ON. Steam is doing its magic.")
    if minutes_left == lid_off_at:
        print(f"   🔓 {minutes_left} min left: lid OFF. The crust turns golden.")
print("   ⏰ Ding!")

crust_color = "golden"
if crust_color == "golden":
    print("   🌟 Golden crust. The bread is done!")
    level_up(50, "Boss Defeated")
else:
    print("   Not yet. Back in for a few more minutes.")`,
  hints: [],
  quiz: { q: 'What is the difference between = and ==?', a: ['Nothing', '= stores a value, == compares two', '== stores it twice'], c: 1, why: 'One puts something in a jar. The other asks if two jars match.' } }
];
const FINISH = `print("🏆 QUEST COMPLETE")
print(f"   You earned {xp} XP and one roasted garlic & rosemary loaf. 🍞")
print("   The recipe was the algorithm all along.")`;
const full = l => l.code.replace(/[«»]/g, '');
const program = () => SETUP + '\n' + LEVELS.map((l, i) => `# Level ${i + 1}: ${l.name}\n${full(l)}\n`).join('\n') + '\n' + FINISH + '\n';
root.BreadQuest = { SETUP, LEVELS, FINISH, full, program };
if (typeof module !== 'undefined') module.exports = root.BreadQuest;
})(typeof window !== 'undefined' ? window : globalThis);
