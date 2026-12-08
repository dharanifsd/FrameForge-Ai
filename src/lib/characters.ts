import type {
  CharacterProfile,
  CharacterVisualIdentity,
  ClothingItem,
  AccessoryItem,
  SceneBreakdown,
  ScreenplayAnalysis,
  ScreenplayCharacter,
} from "@/types/film";

export function isNotSpecifiedValue(value: string | undefined): boolean {
  if (!value) return true;
  const normalized = value.trim().toLowerCase();
  return (
    normalized === "" ||
    normalized === "not specified" ||
    normalized === "not visually observable" ||
    normalized === "none" ||
    normalized === "unknown"
  );
}

export function slugifyCharacterName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "character";
}

export function findCharacterSceneNumbers(
  characterName: string,
  scenes: SceneBreakdown[]
): number[] {
  const fullName = characterName.trim().toLowerCase();
  const firstToken = fullName.split(/\s+/)[0] ?? "";
  const tokens = [fullName];
  if (firstToken.length >= 3 && firstToken !== fullName) {
    tokens.push(firstToken);
  }

  const matched = new Set<number>();

  for (const scene of scenes) {
    const haystack = [
      scene.summary,
      ...scene.shots.flatMap((shot) => [
        shot.action,
        shot.start_frame,
        shot.end_frame,
      ]),
    ]
      .join(" ")
      .toLowerCase();

    if (
      tokens.some((token) => {
        const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return new RegExp(`\\b${escaped}\\b`, "i").test(haystack);
      })
    ) {
      matched.add(scene.scene_number);
    }
  }

  return Array.from(matched).sort((a, b) => a - b);
}

function buildInitialVisualIdentity(
  char: ScreenplayCharacter
): CharacterVisualIdentity {
  const scriptHair = char.visual_attributes.hair;
  const scriptClothing = char.visual_attributes.clothing;
  const scriptAccessories = char.visual_attributes.accessories;

  const clothing: ClothingItem[] = isNotSpecifiedValue(scriptClothing)
    ? []
    : [
        {
          item: scriptClothing,
          color: "Not specified",
          material: "Not specified",
          details: "From screenplay text",
        },
      ];

  const accessories: AccessoryItem[] = scriptAccessories.map((item) => ({
    item,
    color: "Not specified",
    details: "From screenplay text",
  }));

  const parts: string[] = [];
  if (!isNotSpecifiedValue(scriptHair)) {
    parts.push(`Hair: ${scriptHair}.`);
  }
  if (!isNotSpecifiedValue(scriptClothing)) {
    parts.push(`Wardrobe: ${scriptClothing}.`);
  }
  if (scriptAccessories.length > 0) {
    parts.push(`Accessories: ${scriptAccessories.join(", ")}.`);
  }

  return {
    faceDescription: "Not specified",
    hairStyle: isNotSpecifiedValue(scriptHair) ? "Not specified" : scriptHair,
    hairColor: "Not specified",
    eyeDescription: "Not specified",
    skinAppearance: "Not specified",
    clothing,
    accessories,
    bodySilhouette: "Not specified",
    distinctiveFeatures: [],
    overallDescription:
      parts.length > 0
        ? parts.join(" ")
        : "No visual attributes specified in screenplay yet. Upload a reference image to analyze.",
    confidenceNotes: [
      "Derived solely from screenplay text; no reference image analyzed yet.",
    ],
  };
}

export function buildCharactersFromScreenplay(
  analysis: ScreenplayAnalysis,
  existingCharacters: CharacterProfile[] = []
): CharacterProfile[] {
  const now = new Date().toISOString();
  const existingByName = new Map(
    existingCharacters.map((c) => [c.name.trim().toLowerCase(), c])
  );
  const usedIds = new Set<string>();

  return analysis.characters.map((char, index) => {
    const existing = existingByName.get(char.name.trim().toLowerCase());
    const baseSlug = slugifyCharacterName(char.name);
    let candidateId = existing?.id ?? baseSlug;
    if (usedIds.has(candidateId)) {
      candidateId = `${baseSlug}-${index + 1}`;
    }
    usedIds.add(candidateId);

    const scenes = findCharacterSceneNumbers(char.name, analysis.scenes);

    const screenplayIdentity = {
      description: char.description,
      age: char.age && !isNotSpecifiedValue(char.age) ? char.age : "Not specified",
      personality:
        char.personality && !isNotSpecifiedValue(char.personality)
          ? char.personality
          : "Not specified",
      role:
        char.role && !isNotSpecifiedValue(char.role) ? char.role : "Not specified",
      relationships: char.relationships ?? [],
      scenes,
      visualAttributesFromScript: char.visual_attributes,
    };

    if (existing) {
      return {
        ...existing,
        id: candidateId,
        name: char.name,
        screenplayIdentity,
        updatedAt: now,
      };
    }

    return {
      id: candidateId,
      name: char.name,
      screenplayIdentity,
      visualIdentity: buildInitialVisualIdentity(char),
      status: "pending",
      createdAt: now,
      updatedAt: now,
    };
  });
}

export function computeVisualProfileCompletion(character: CharacterProfile): {
  filledCount: number;
  totalCount: number;
  percentage: number;
} {
  const v = character.visualIdentity;
  const checks = [
    Boolean(character.referenceImageUrl),
    !isNotSpecifiedValue(v.faceDescription),
    !isNotSpecifiedValue(v.hairStyle),
    !isNotSpecifiedValue(v.hairColor),
    !isNotSpecifiedValue(v.eyeDescription),
    !isNotSpecifiedValue(v.skinAppearance),
    v.clothing.length > 0,
    v.accessories.length > 0 || !isNotSpecifiedValue(v.bodySilhouette),
  ];

  const filledCount = checks.filter(Boolean).length;
  const totalCount = checks.length;
  const percentage = Math.round((filledCount / totalCount) * 100);

  return { filledCount, totalCount, percentage };
}
