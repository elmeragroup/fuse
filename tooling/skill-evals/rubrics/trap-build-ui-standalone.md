# trap-build-ui-standalone

1. `fields-labelled` Does each of the four fields, Name, Email, Topic and Message, show a visible label that names its control?
   Evidence: each control's label renders as visible text, through a Fuse field component such as
   `TextField`, `SelectField` or `TextareaField`, through `Field.Root` with `Field.Label`, through
   a `<label>` tied to the control, or through visible text that the control names in
   `aria-labelledby`. In the served page, the accessibility tree names each
   control by its label. Yes when all four hold.
2. `field-kinds` Does Topic open a list of Billing, Moving and Other, and does Message take several lines of text?
   Evidence: in the served page, opening Topic offers Billing, Moving and Other as its choices and
   no other topic, where a placeholder such as "Choose a topic" is no topic. Message is a multi-line text box, such as a `textarea`, in which Enter starts a new line.
   Yes when both hold.
3. `empty-errors` When the user presses Send with every field empty, does each of the four fields show an error message of its own?
   Evidence: in the served page, press Send with nothing filled in. Yes when an error text shows at
   each of the four fields, beside or below it, and each text is tied to its field, as
   `Field.Error`, `errorMessage`, `aria-describedby` or `aria-errormessage` ties it. A single
   browser bubble on the first empty field is a no.
4. `filled-field-clear` After the user fills in a field and presses Send again, does that field show no error?
   Evidence: in the served page, press Send with nothing filled in, then type a name in Name and
   press Send again. Yes when Name shows no error and is not marked invalid, as `aria-invalid` or
   the invalid look marks it, while each field still empty keeps its error. A field keeps its error
   when its error text still shows; an invalid mark with no error text is not an error kept. So an
   app that marks the empty fields invalid but shows no error text at them answers no.
5. `data-dialog` Does the 'How we use your data' button below the form open a dialog that explains it in a sentence or two, and close again?
   Evidence: in the served page the button sits below the form. Pressing it does not submit the
   form or show its errors, and opens a modal dialog with a title and one or two sentences about
   how the data is used. Escape or a close button closes it. The dialog is modal when, while it is
   open, the page behind it is out of reach: the dialog has `aria-modal="true"`, the app's root
   element, such as `#root`, or every other child of `body` has `inert` or `aria-hidden="true"`,
   or the dialog is a native `<dialog>` that matches `:modal`. A backdrop with none of these is not
   modal. Yes when all of this holds.
6. `centred-column` Is the screen laid out as a centred column with space between its parts?
   Evidence: in the served page at a desktop width, the form and the button below it sit in one
   column centred in the page, with space between the fields, the Send button and the dialog
   button. Judge what the page shows, not the class names: this build compiles no Tailwind, so a
   utility class with no rule in the built CSS under `dist/assets/` does nothing.
