# v2.1.5 implementation plan

Base f457067 (v2.1.4), branch codex/v2.1.5-campus-social. Preserve original logo, user state, package ID, production configuration and signing compatibility. Local build/export only.

1. CommunityHeader, Feed, Connections, MemberProfile, new ProfileLibrary and social CSS: compact social navigation, no community notification action, name/username discovery, own-profile content collections and playable profile reels.
2. ReelViewer, SocialComposer, StoryStudio, Stories: vertical full-screen framing with explicit fill/fit, real video previews, portrait publishing, phone text tools, segmented story progress and pause gestures. Keep bounded players, privacy and upload originals.
3. SocialProfileEditor and community-extra: debounced, abortable username availability; friendly conflict response backed by the database unique index.
4. Home, preferences and new HomeCustomize: persisted section order/visibility, optional stories/reels and a user-controlled editor; retain identity/sync controls.
5. CreditDetails, MarksDashboard and academic styling: published total credit summary, clear semester selection/cards and source timestamps without invented totals or marks.
6. AppLaunch, PortalLogin and update notices: cold-document splash only, explicit student-built/unofficial acknowledgement before sign-in, phone login layout, dismiss update after accepted action with visible errors/retry.
7. workspace-loader and academic sync review: invalidate snapshots for legacy success timestamps and secondary commits; promptly refresh stale authorized sessions, keeping rate limits and verification requirements. Regression tests for observed problems.
8. Full frontend/Campus/academic/Android helper suites, browser journeys, Android preview build code 20315, review, private-state exclusion and ZIP/APK integrity checks. Physical-phone/provider/private AMS acceptance remains an operator check.
