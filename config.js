// =====================================================================
//  YOUR GAME SETTINGS
//  Change the words between the quotes, save this file, and reload.
// =====================================================================
window.GAME_CONFIG = {

  // ---- Game name -----------------------------------------------------
  name: "CROSSY ROAD",   // big title on the start screen and browser tab
  shortName: "CROSSY ROAD",     // short name under the app icon
  // (Also change "name" and "short_name" in manifest.webmanifest.)

  // ---- Your logo -----------------------------------------------------
  // 1. Put your logo picture in this folder (a PNG with a see-through
  //    background looks best), for example: logo.png
  // 2. Type its file name between the quotes below.
  // Leave it as "" to show the game name in big letters instead.
  logo: "crossyroad.png",
  showNameWithLogo: false,  // true = show the name under your logo too

  // ---- Music ---------------------------------------------------------
  // "built-in" = the game's own songs (a different song for each world)
  // "midi"     = your own music.mid (stored in music-data.js)
  music: "built-in",

  // ---- Test mode -----------------------------------------------------
  // true = every character, gear and world unlocked, 9999 coins, and a
  // "can't get hit" switch in Settings. Test progress is kept separate.
  // Set back to false before you share the game.
  // (You can also add ?test to the end of the game's address.)
  testMode: false,

  // ---- Names ---------------------------------------------------------
  // Change any name on the right. Don't change the word on the left
  // (that's how the game knows which one it is).
  names: {
    // Characters (the last three are secret prizes)
    chicken     : "Chicken",
    pig         : "Big Fat Pig",
    gifty       : "Gift Box",
    duck        : "Baby Duck",
    pigeon      : "Poopy Pigeon",
    bunny       : "Bunny",
    penguin     : "Slippy Penguin",
    goat        : "Giddy Goat",
    sheep       : "Sheep",
    cow         : "Cow",
    bull        : "Mad Bull",
    robot       : "Rusty Robot",
    llama       : "Llama",
    capybara    : "Capybara",
    beaver      : "Bashy Beaver",
    frog        : "Frog",
    snail       : "Snail",
    kangaroo    : "Kangaroo",
    crab        : "Crabby Crab",
    monkey      : "Monkey",
    squirrel    : "Squirrel",
    santa       : "Santa",
    ghost       : "Ghost",
    car         : "Car",
    snowman     : "Snowman",
    leprechaun  : "Leprechaun",
    turkey      : "Turkey",
    fox         : "Fox",
    panda       : "Panda",
    cat         : "Cat",
    dog         : "Dog",
    owl         : "Owl",
    koala       : "Koala",
    unicorn     : "Unihorse",
    dragon      : "Dragon",
    alien       : "Alien",
    dino        : "Dino",
    piggybank   : "Piggy Bank",
    frankenstein: "Frankenstein",
    mallard     : "Mallard",
    goose       : "Goose",
    racehorse   : "Thoroughbred",
    fish        : "Floppy Fish",
    giraffe     : "Giraffe",
    clown       : "Clown",
    polarbear   : "Polar Bear",
    flea        : "Flea",
    wizard      : "Mad Wizard",
    gingerbread : "Gingerbread Man",

    // Gear (worn by your character in the game)
    tophat      : "Top Hat",
    partyhat    : "Party Hat",
    crown       : "Crown",
    cowboy      : "Cowboy Hat",
    cap         : "Baseball Cap",
    beanie      : "Winter Beanie",
    viking      : "Viking Helmet",
    propeller   : "Propeller Cap",
    bow         : "Hair Bow",
    sunglasses  : "Sunglasses",
    nerd        : "Nerd Glasses",
    hearts      : "Heart Glasses",
    mustache    : "Mustache",
    bowtie      : "Bow Tie",
    scarf       : "Cozy Scarf",
    tux         : "Tuxedo",
    backpack    : "Backpack",
    cape        : "Hero Cape",
    jetpack     : "Jetpack",
    wings       : "Angel Wings",
    astronaut   : "Astronaut Helmet",
    chef        : "Chef Hat",
    gradcap     : "Graduation Cap",
    santahat    : "Santa Hat",
    halo        : "Angel Halo",
    sombrero    : "Sombrero",
    pilgrim     : "Pilgrim Hat",
    liberty     : "Liberty Crown",
    gradrobe    : "Graduation Gown",
    santasuit   : "Santa Suit",
    lederhosen  : "Lederhosen",

    // Worlds
    meadow      : "Meadow",
    winter      : "Winter Wonderland",
    desert      : "Desert",
    space       : "Outer Space",
  },
};
