"use strict";

module.exports = {
  "id": "ruby_stray",
  "name": "Ruby Stray",
  "source": {
    "behaviorEntity": "stray.json",
    "clientEntity": "stray.entity.json"
  },
  "identifier": "orespawn:ruby_stray_generated",
  "patches": [
    {
      "op": "set",
      "path": [
        "minecraft:entity",
        "components",
        "minecraft:type_family",
        "family"
      ],
      "value": [
        "stray",
        "skeleton",
        "monster",
        "mob",
        "undead",
        "orespawn_ruby_ally"
      ]
    }
  ]
};
