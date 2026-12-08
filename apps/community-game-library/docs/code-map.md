# Community Game Library: code map

Where each folder and file lives and what it holds, kept current as each unit adds files. Section names in parentheses, such as Testing, are the app's [AGENTS.md](../AGENTS.md)'s or [testing.md](testing.md)'s.

The spec's code map, as far as it's built (U1 to U24):

```
app/
  (api)/api/auth/[...path]/  # Neon Auth's endpoints, passed through; logged by status, path and class
  (api)/api/cron/daily/      # the daily run (KTD8, U17): POST with CRON_SECRET as a bearer token
  (auth)/welcome/            # where signed-out visitors start: A1, or A9 inside a chat app's browser
                             # (page.tsx, welcome-screen.tsx)
  (auth)/auth/[path]/        # Neon's forms: make an account (A2), sign in (A8); layout.tsx loads the kit
  (start)/start/             # the steps before the app: profile/ (A4; ?friend= after a friend link), friends/
                             # (A5, U10), home-screen/ (A6)
  f/[token]/                 # a friend link (U10): A3 signed out, A9 in a chat app's browser, friends at once
                             # signed in (link-screens.tsx, open-link.tsx)
  n/[token]/                 # a night's link (U19): D14 signed out, A9 in a chat app's browser, on the
                             # night's list signed in (night-link-screen.tsx, open-night.tsx)
  (legal)/                   # the privacy policy (privacy/) and terms of use (terms/), static and open
                             # signed out for Google's consent screen; legal-page.tsx, their shell
  (main)/                    # the signed-in app: layout.tsx (the shell, below; account-gate.tsx), page.tsx
                             # (the Library: All friends since U8, search at ?q= since U6, with
                             # library-search.tsx and library-search-results.tsx, shared with My library),
                             # loading.tsx (its header and skeleton); library-views.tsx (All friends | My
                             # library, U7);
                             # games/[id]/ (B5, B11, B13; C1 in ask-to-borrow.tsx, U12; C10 in
                             # join-line.tsx, U15); my-library/ (B6,
                             # A7), my-library/add/ (B8) and
                             # my-library/suggest/ (B9); admin/ (G1; suggestions/[id]/ G2, suggestions/answered/
                             # G7, games/ G5, games/new/ G3, games/[id]/ G4; admin-reads.ts, their Not found;
                             # admin-loading.tsx, the skeleton each route's loading.tsx renders);
                             # copies/[id]/ (B7, B14: copy-form.tsx, remove-copy.tsx); friends/ (E1, with
                             # E2's sheet at ?show=friend-link, which the sheet then drops from the
                             # address (a reload shows Friends alone); link/, E2's old address, which sends there;
                             # [userId]/ E3, with E4's dialog in unfriend-button.tsx, U10); inbox/ (F1
                             # and F2, with mark-read.tsx, U11); loans/ (C4's Needs you and You asked, U12;
                             # In line, U15; Record a loan and Past loans, U16); loans/record/ (C9, with
                             # record-loan-form.tsx, U16); loans/past/ (C12, ?show=lent, U16);
                             # loans/[id]/ (C16, C2 with answer-form.tsx, C17 and C3's top, U12;
                             # loan-move-button.tsx, the moves that ask first; U13: C3's pick-up-form.tsx,
                             # C17's owner-pick-up.tsx, C5 and C7 in out-views.tsx with give-back-form.tsx
                             # and C8's is-it-back.tsx, and loan-parts.tsx, the parts the
                             # boards share; U14: C6's more-time-sheet.tsx, C13's more-time-answer.tsx,
                             # C14's change-due-sheet.tsx, C15's call-back-button.tsx, date-choice.tsx;
                             # U15: load-loan.ts, the pages' one read; pass-along/ (C11), with
                             # pass-along-moves.tsx (I gave it to Jo, I still have it); C7's
                             # remove-from-line.tsx);
                             # nights/ (D1, U18), new/ (D5, with D6's pick-games-sheet.tsx;
                             # new-night-start.ts), night-form.tsx (D5's fields, Edit's too),
                             # [id]/ (D2, D4, D7, D13, with load-night.ts; U19's night-answer.tsx, YourAnswer
                             # and D3's sheet, night-link.tsx, night-waitlist.tsx, table-games.tsx),
                             # [id]/edit/ and [id]/invite/ (D10, U19); [id]/what-to-play/ (D8) and
                             # [id]/tables/ (D9), each with its view, U20; [id]/cancel-night.tsx
                             # (Cancelling and D11), [id]/calendar/ (KTD24's route) and past/ (D12), U21;
                             # you/ (E5), you/edit/ (E6) and
                             # you/notices/ (E7, U11); you/delete/ (E8, with E9's dialog in
                             # delete-account.tsx) and admin/accounts/ (G8, remove-account.tsx), U22;
                             # you/catalog/ (About the catalog, Y1's row on You), U24
  account/[path]/            # Neon's account views, under the kit's own layout (no link to it yet)
  removed/                   # a removed account's only page
  _components/               # the look (U2, see Screens): app-header (AppBar, AppHeader; U11's
                             # MemberTools, the bell and the piece, and ShellTabBar, the counted tabs), back-link,
                             # bell, changed-notice, confirm-dialog (and LeaveGuardDialog), cover,
                             # cover-thumb (52px, or 32 in a field), date-sheet, dice, group, icons,
                             # list-row, no-connection, page-column, photo-field, piece, seats,
                             # share-button (ShareButton, B3's; ShareAndCopy, every link's Share and Copy),
                             # sheet, stamp, tab-bar, tab-count, track; action-form. U5's: auth-notice,
                             # home-screen-steps, open-in-browser (A9's Copy the link), piece-picker,
                             # profile-form (A4 and E6), steps. U6's: copy-row and copy-state (a copy and
                             # its words, B13; U12's copySummary, and a row's action), game-row
                             # (GameCardRow, CatalogRow), game-video. U7's:
                             # i-own-it (IOwnIt, and AddedTally and AddedSoFar, B8's count), in-my-box,
                             # saved-switch (a switch that saves as it flips). U8's: library-list (the one
                             # list), library-controls (Filter, Sort, chips), filter-sheet (B2), sort-sheet
                             # (B12). U9's: game-form (G3 and G4). U13's: loan-track (a loan's spaces on
                             # the track, trackSpaces); date-sheet's until. U15's: leave-line (Leave the
                             # line, from a game's page or the request's). U18's: night-row (NightCard,
                             # D1's card; NightRow, E3's row; NightStamp), attendee-list (D7's Going),
                             # seats' card size, day-field (U13's, moved here). U19's: link-gone (a link's
                             # page frame, the friend link's). U10's: friend-row (a person with Accept and
                             # Decline, You asked and Cancel request, or Add friend), what-its-for (A1's and
                             # A3's three lines). Hector's design calls (2026-11-25): icon-combobox
                             # (IconCombobox, a friend or a game by its piece or cover, in place of U2's
                             # people-picker), share-my-friend-link (ShareMyFriendLink and
                             # FriendLinkOnArrival, E2's sheet), and G3's and G4's game-categories (the
                             # chips) and base-game-field (Expansion of)
  _lib/                      # U23: saved-copy.ts (refreshIfSaved, registerSavedCopies, clearSavedPages),
                             # link-previews.ts (Y2's words and each page's preview metadata);
                             # current-user, auth-paths, safe-redirect, call-action, use-closes-on-leave,
                             # notify, leave-guard, changed-lines, share, shrink-image. U5's: account
                             # (getAccount and the gate), auth (the browser's auth client), auth-localization,
                             # auth-notice. U11's: notice-text (noticeText: a notice's line, detail, link and
                             # stamp, with notice-text/, one file per group), shell-counts (getShellCounts)
  _providers/                # auth-provider: Neon's kit, for the sign-in and account layouts only
  actions/                   # shared.ts: ActionState, actionLogger, text, toActionError (not "use server");
                             # profile.ts: createProfile, updateProfile, removePhoto; copies.ts (U7):
                             # addCopy, undoAddCopy, putInBox, saveCopy, setLending, setPassAlongForAll,
                             # removeCopy; suggestions.ts (U9): suggestGame; admin.ts (U9): answerSuggestion,
                             # addGame, updateGame, and findGames (Expansion of's search, 2026-11-25);
                             # friends.ts (U10): getFriendLink (E2's sheet as it opens, 2026-11-25),
                             # makeFriendLink (which gives back the new link), openFriendLink,
                             # sendFriendRequest, answerFriendRequest, cancelFriendRequest, unfriend;
                             # notices.ts (U11): markInboxRead, setNoticeGroup; loans.ts (U12): requestLoan,
                             # withdrawRequest, answerRequest, cancelLoan; U13: confirmPickUp, giveBack,
                             # confirmReturn; U14: askMoreTime, answerMoreTime, changeDueDate, callBack;
                             # U15: requestLoan's join, leaveLine, removeFromLine, passAlong,
                             # confirmPassAlong, takeBackPassAlong; U16: recordLoan; nights.ts (U18):
                             # createNight, updateNight, setNightSwitch; U19: answerNight, inviteToNight,
                             # makeNightLink, openNightLink, removeFromWaitlist, bringGames, voteOnGame
  layout.tsx, globals.css, error.tsx, not-found.tsx; manifest.ts, icon.svg (the design system's
                             # icon, with a title) and apple-icon.png (U23); _components' saved-copy.tsx
                             # (SavedCopy, in the (main) layout) and clear-saved-copies.tsx (on /welcome
                             # and /removed), U23
public/                      # icons/ (192 and 512) and previews/ (app, friend, night), PNG files (U23);
                             # sw.js, built and gitignored
service-worker/              # rules.ts, handlers.ts, worker.ts: the phone's saved copies (U23, see
                             # Saved copies below), recipes'
src/
  entities/
    errors/                  # common.ts (recipes' errors, each naming itself, and ChangedError with its
                             # CHANGED_REASONS), loggable.ts (job-search's)
    models/                  # a Zod model per table (see Data Model), with its own fixed lists;
                             # user, session, transaction, logger; notice.model.ts's InboxNotice, a notice
                             # with what it points at (U11); user-profile.model.ts's formerMember (U22)
    loan.ts                  # the statuses, LOAN_MOVES and canMove, PASS_ALONG_FOLLOW_ONS, the
                             # periods and datesAtPickUp, isOverdue, lineOf, copyState (KTD6), ordinal;
                             # U14's MORE_TIME_DAYS and moreTimeFrom; U16's ENDED_STATUSES and daysLate;
                             # U22's isUnsettled, a loan to settle before its members can leave
    account-state.ts         # AccountState: removed, needs-profile, or ready (KTD3)
    in-app-browser.ts        # IN_APP_BROWSERS and inAppBrowserOf: A9's list, each pattern with its source
    night.ts                 # seatsTaken and seatsOpen (the host counts), isUpcoming (until its Eastern
                             # day is over; U18); fits, waitlistOf and movingUp (R31, AE4; U19)
    what-to-play.ts          # KTD23's rules (U20): whatToPlay, the fits best first with why and the games
                             # left out with why; startingTime, the time a night gives; minutesWords;
                             # leftOutWords, Left out's line: three reasons, then how many more (2026-11-25)
    tables.ts                # splitTables (U20): the fewest even tables, each with its best game, and
                             # one table for all when a game seats everyone
    calendar-file.ts         # a night as one iCalendar event (calendarFile, calendarFileName; KTD24, U21)
    reminders.ts             # which reminders the daily run writes on a day, and which returns it closes
                             # (loanReminders, returnClosesToday; KTD8, U17)
    notice-types.ts          # NOTICE_TYPES with their groups, NOTICE_GROUPS in E7's order,
                             # DEFAULT_NOTICES_OFF
    piece.ts                 # PIECE_SHAPES, PIECE_COLORS, PEOPLE_ONLY_COLORS (R51); CoverColor and
                             # coverColorOf, a game's token color
    profile-photo.ts         # what a photo may be (types, 300 KB), its signed address's hour, the
                             # "didn't upload" line
    search-title.ts          # toSearchTitle and SEARCH_MATCH_ABOVE (KTD10); SEARCH_ORDERS, the Library's
                             # shelves first or Add games' closest first
    game-card.ts             # gameCard: a game's card in a list from its copies' states (B1, B10)
    game-facts.ts            # a game's facts and lines in the boards' words, only what it has (rule 14);
                             # tableLine, a game's line on a night's table ("Best at 4 · 45–60 min", U18)
    listed.ts                # "A, B and C", a list in a sentence (U15)
    library-filters.ts       # R11 to R13 (U8): the address's view (parseLibraryView, libraryViewSearch),
                             # listLibrary (filter, sort, what to offer, B4's dropSuggestions) over
                             # LibraryItems, countMatches (B2's live count, in games, not copies), and the
                             # chips', count line's and B4's words
    video-link.ts            # videoEmbed, recipes'
    link-token.ts            # a link's 8-character code in Crockford's base 32 (newLinkToken, linkTokenOf),
                             # FRIEND_LINK_DAYS (U10; nights' links take the same form)
    share-message.ts         # the ready messages for the share sheet (R52): the friend link's (U10),
                             # callBackMessage (C18, U14), nightLinkMessage (D7, D10, U19) and
                             # nightCancelledMessage (D15, U21)
    ways-in.ts               # WAYS_IN (Google, a password), WayIn and signedInLine, E5's account line
                             # (2026-11-25)
    week.ts                  # dates as "YYYY-MM-DD", todayIn, PLAN_TIME_ZONE = America/New_York (KTD9),
                             # formatDate ("Fri, Nov 20", with the year once it isn't this year),
                             # formatWeekday and formatMonthDay, its parts; formatDay ("today", "yesterday",
                             # "Nov 2") and formatTime ("9:12 AM", U9); formatDayName ("Friday") and
                             # formatNoticeTime ("25 min ago", "Yesterday", "Fri", U11); a night's
                             # formatClock ("7 PM") and formatTimes ("7 to 10:30 PM"), and atTimeIn and
                             # clockIn, between a day's clock time in Eastern and a moment (U18)
  application/
    repositories/            # interfaces (U4): friendships, loans (reads; U8's pick-up counts), notices (add), removed-users,
                             # user-profiles, user-settings; U6: games (reads, and U9's writes), user-games
                             # (reads, and U7's writes); U9: game-suggestions; U10: friend-links,
                             # friend-requests, and friendships' getSince and listFriendsOfFriends, loans'
                             # setStatus and user-games' lock, the first loan write; U11: notices'
                             # listForUser, countUnread and markRead, loans' listByIds and
                             # listOpenForBorrower; U12: loans' getById, create and update; U16: loans'
                             # listEndedForBorrower and listEndedForCopies; U17: loans' listInStatuses,
                             # notices' addReminder, and game-nights' listGoingToNightsStarting; U18:
                             # game-nights' getById, lock, listVisibleFrom, create, update, listAttendees,
                             # getAttendee, addAttendee, listGames and addGames, and user-games' listByIds;
                             # U19: game-nights' getByLinkToken, updateAttendee, removeAttendee,
                             # listWaitingInvites, listWentWith, removeGames and the votes; U22:
                             # removed-users' add, user-profiles' listAll and remove, user-settings' and
                             # friend-links' remove, notices' removeAllFor, game-nights' removePlacesOf;
                             # sign-ins' anonymize, in Neon Auth's tables (2026-11-24); sign-ins' listEmails
                             # (G8) and listWaysIn (E5), games' listCategories, and user-games' hasCopies
                             # and isInABox (2026-11-25)
    services/                # interfaces: authentication (U22's signOut), logger,
                             # transaction-manager, file-storage
    use-cases/account/       # U22: list-what-ends, delete-account, and end-account.ts (endAccount,
                             # removePhotoFile), what deleting and the admin's removal share; list-ways-in
                             # (E5's account line, 2026-11-25)
    use-cases/admin/         # require-admin; U22: list-accounts (G8's search), remove-account
    use-cases/catalog/       # get-game, search-games (U6)
    use-cases/copies/        # add-user-game, get-user-game, list-library (U8), list-my-library, put-in-box, remove-user-game,
                             # require-own-copy (a plain function), set-lending, set-pass-along-for-all,
                             # update-user-game (U7)
    use-cases/friends/       # require-friend (KTD4); U10: get-friend-link, make-friend-link, check-friend-link,
                             # open-friend-link, list-friends, list-people-you-may-know, get-friend,
                             # send-friend-request, answer-friend-request, cancel-friend-request, unfriend;
                             # people-you-may-know.ts (friendsOfFriends), the read E1 and A5 share
    use-cases/loans/         # U12: request-loan, withdraw-request, answer-request, cancel-loan, list-loans,
                             # get-loan; locked-loan.ts (lockedLoan), where every move of a loan starts;
                             # U13: confirm-pick-up, give-back, confirm-return; U14: ask-more-time,
                             # answer-more-time, change-due-date, call-back; U15: pass-along,
                             # confirm-pass-along, take-back-pass-along, and the-line.ts (firstInLine,
                             # tellWhoseTurn, BACK_IN_LINE), which the moves share; U16: record-loan,
                             # get-record-loan-choices, list-past-loans
    use-cases/daily/         # run-daily (KTD8, U17)
    use-cases/nights/        # U18: create-night, update-night, list-nights, get-night,
                             # get-night-game-choices (D6's copies); can-see-night.ts (nightToSee, KTD4),
                             # where every night's read starts; night-cards.ts (nightCards), which
                             # list-nights and get-night share; U19: answer-night, invite-to-night
                             # (mayInvite), get-invite-choices, make-night-link, check-night-link,
                             # open-night-link, remove-from-waitlist, add-game-to-night,
                             # remove-game-from-night, vote; night-seats.ts (fillSeats, leaveTable) and
                             # bring-games.ts (nightToBringTo), which the moves share; U20: what-to-play,
                             # split-tables, and play-choices.ts (playChoices), the games they read;
                             # U21: cancel-night, list-past-nights, and nightToChange (can-see-night.ts),
                             # where every change to a night starts; U22: cancel-and-tell.ts
                             # (cancelAndTell), which cancelling a night and its host's leaving share
    use-cases/notices/       # list-inbox, mark-inbox-read, get-tab-counts (U11); notice-groups.ts
                             # (shownTypes), the types a member's settings show
    use-cases/suggestions/   # suggest-game, list-suggestions, list-answered-suggestions, get-suggestion,
                             # answer-suggestion, add-game, update-game, find-games-to-edit, get-game-to-edit
                             # (U9); list-categories (G3's and G4's chips, 2026-11-25); answer-step
                             # (answerSuggestion) and game-record (checkFamily, checkTypeChange,
                             # creditOnlyItsImage, storeGameImage), plain functions they share
    use-cases/profile/       # create-profile, get-account-state, get-profile, list-taken-pieces,
                             # remove-photo, set-photo, update-profile; get-notice-settings and
                             # update-notice-settings (U11)
  interface-adapters/
    controllers/account/     # one per use case of account/, and admin/'s list-accounts and
                             # remove-account (U22)
    controllers/catalog/     # get-game, search-games
    controllers/friends/     # one per use case of friends/, but require-friend (U10)
    controllers/copies/      # one per use case of copies/, but require-own-copy
    controllers/daily/       # run-daily (U17)
    controllers/loans/       # one per use case of loans/ (U12)
    controllers/nights/      # one per use case of nights/ (U18); night-fields.ts, D5's field rules and
                             # its times as moments (detailsOf)
    controllers/notices/     # one per use case of notices/ (U11)
    controllers/suggestions/ # one per use case of suggestions/; form-fields.ts, the forms' field rules
    controllers/profile/     # one per use case of profile/ (they check the user and the input)
  infrastructure/
    drizzle-errors.ts        # names drizzle's query error for the logs
    repositories/            # base.repository.ts, then one per interface, each with its .mock.ts
    services/                # neon-auth, transaction-manager, console-logger, s3-file-storage, with mocks
di/                          # container.ts, types.ts, modules: access (with removed users and sign-ins),
                             # account (U22's use cases, and E5's list-ways-in, 2026-11-25),
                             # authentication, catalog (games, U6), copies (user games, U6; U7's use cases),
                             # file-storage, suggestions (U9),
                             # friends (friendships, U4; requests, links and their use cases, U10), loans
                             # (U12's use cases),
                             # logger, notices (U11's use cases), profile (profiles and settings), transaction,
                             # nights (game nights, U17's read; U18's use cases) and daily (the daily
                             # run, U17)
db/                          # schema.ts (every table, U3), index.ts, migrations/ (0000_all_tables,
                             # 0001_image_credits);
                             # catalog.jsonl, the catalog's games (H6, see The catalog's dataset)
lib/                         # auth/server.ts, logger.ts
scripts/                     # check-test-database.ts, require-migrations.ts, migrate-production.ts,
                             # seed.ts (U4); lib/ (migrations.ts, terminal.ts); build-service-worker.ts
                             # (U23), which builds public/sw.js before next build; shape-catalog.ts, which
                             # makes db/catalog.jsonl, with its rules in lib/catalog.ts (H6); load-catalog.ts,
                             # which loads it into games, and lib/target-database.ts, which tells the test
                             # project's database from production's for it, the seed and the migration (U24)
tests/                       # bun:test, mirroring the tree; db/schema.test.ts; _support/ (see Testing)
proxy.ts
```
