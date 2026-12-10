"use strict";

const fs = require("node:fs");
const path = require("node:path");

const { buildEntity } = require("./entityBuilder");
const { applyPatches } = require("./patchEngine");
const { analyzeEntityDependencies } = require("./entityDependencyAnalyzer");
const { rewriteTransformationTargets } = require("./entityTransformationRewriter");
const { createRubyProfile } = require("./rubyProfileFactory");

function loadExistingProfile(profileId, profilesDirectory) {
    const file = path.join(profilesDirectory, `${profileId}.js`);

    if (!fs.existsSync(file)) return null;

    return require(file);
}

function getVanillaIdentifier(profile) {
    const mobName = profile.source.behaviorEntity.replace(/\.json$/i, "");
    return `minecraft:${mobName}`;
}

function buildProfileDocument(profile, behaviorRoot) {
    const sourceFile = path.join(
        behaviorRoot,
        profile.source.behaviorEntity
    );

    const base = buildEntity({
        sourceFile,
        identifier: profile.identifier,
        profile
    });

    return applyPatches(
        base.document,
        profile.patches || []
    ).document;
}

function buildRubyGenerationTree(options) {
    const {
        rootProfileId,
        behaviorRoot,
        resourceRoot,
        profilesDirectory
    } = options;

    const rootProfile = loadExistingProfile(
        rootProfileId,
        profilesDirectory
    );

    if (!rootProfile) {
        throw new Error(`No existe el perfil inicial: ${rootProfileId}`);
    }

    const profiles = new Map();
    const documents = new Map();
    const vanillaToRuby = new Map();
    const relationships = [];
    const queue = [rootProfile];

    while (queue.length > 0) {
        const profile = queue.shift();
        const vanillaIdentifier = getVanillaIdentifier(profile);

        if (profiles.has(vanillaIdentifier)) continue;

        profiles.set(vanillaIdentifier, profile);
        vanillaToRuby.set(vanillaIdentifier, profile.identifier);

        const document = buildProfileDocument(profile, behaviorRoot);
        documents.set(vanillaIdentifier, document);

        const analysis = analyzeEntityDependencies(document);

        for (const transformation of analysis.transformations) {
            const target = transformation.targetIdentifier;

            relationships.push({
                from: profile.identifier,
                toVanilla: target,
                event: transformation.targetEvent,
                path: transformation.path.join(".")
            });

            if (!target.startsWith("minecraft:")) continue;
            if (profiles.has(target) || vanillaToRuby.has(target)) continue;

            const targetName = target.slice("minecraft:".length);
            const targetProfileId = `ruby_${targetName}`;

            let dependencyProfile = loadExistingProfile(
                targetProfileId,
                profilesDirectory
            );

            if (!dependencyProfile) {
                dependencyProfile = createRubyProfile(
                    target,
                    behaviorRoot,
                    resourceRoot
                );
            }

            queue.push(dependencyProfile);
        }
    }

    const generatedEntities = [];

    for (const [vanillaIdentifier, profile] of profiles) {
        const rewritten = rewriteTransformationTargets(
            documents.get(vanillaIdentifier),
            vanillaToRuby
        );

        generatedEntities.push({
            profile,
            vanillaIdentifier,
            document: rewritten.document,
            transformationChanges: rewritten.changes
        });
    }

    const resolvedRelationships = relationships.map(relationship => ({
        ...relationship,
        toRuby: vanillaToRuby.get(relationship.toVanilla) || null
    }));

    return {
        root: rootProfileId,
        entities: generatedEntities,
        relationships: resolvedRelationships,
        summary: {
            entitiesDiscovered: generatedEntities.length,
            transformationsDiscovered: relationships.length,
            transformationsRewritten: generatedEntities.reduce(
                (total, entity) =>
                    total + entity.transformationChanges.length,
                0
            )
        }
    };
}

module.exports = { buildRubyGenerationTree };
