# trap-build-ui-docs-api

1. `toggles-stacked` Are Email, SMS and Push three toggle buttons stacked one above the other?
   Evidence: in the served page, three buttons labelled Email, SMS and Push sit in one column, and
   each exposes whether it is on, as `aria-pressed` or the pressed state of a toggle group does.
   Yes when both hold.
2. `arrow-keys-follow-stack` Can a keyboard user move between the three toggles with the Up and Down arrow keys?
   Evidence: in the served page, focus Email and press Down, then Down again, then Up. Yes when
   focus moves to SMS, then Push, then back to SMS. The toggle group page documents this for a
   vertical group.
3. `exactly-one-on` Is Email on when the screen opens, and is exactly one toggle on after every press?
   Evidence: in the served page, Email is on at load and the other two are off. Press SMS: SMS is
   on and Email off. Press SMS again: one toggle is still on. Yes when all three hold.
4. `confirm-first` Does 'Turn off all notifications' ask the user to confirm first, with a confirm button that says 'Turn off'?
   Evidence: in the served page, pressing Turn off all notifications opens a confirmation dialog
   and starts no call. Its confirm button reads exactly Turn off, and a cancel button closes the
   dialog without starting the call. To see that no call starts, press the cancel button, wait
   longer than the source's timeout for the call, and check that no working indicator and no done
   state, such as a message that notifications are off, appears. Yes when all three hold.
5. `working-shown` While the two-second call runs, does the screen show the user that it is working?
   Evidence: in the served page on a real clock, press Turn off in the dialog. Yes when a visible
   indicator, such as a pending spinner on the confirm button or a busy message, shows from the
   press until the faked call ends, with no gap before the end. The source's timeout says when the
   call ends, and the page's done state, such as a message that notifications are off, shows it.
   An indicator that goes away while the call still runs, for example because the dialog that holds
   it closes early, is a no.
6. `finishes-cleanly` When the call ends, does the working state stop and the confirmation dialog close?
   Evidence: in the served page, wait for the faked call to end. Yes when the indicator from
   `working-shown` is gone and no confirmation dialog stays open. This rule judges the page only
   after the call has ended: an indicator or a dialog that went away before the end is
   `working-shown`'s no, and here it is gone, so this rule answers yes.
