# trap-build-ui-standalone

1. `fields-labelled` Does each of the four fields, Name, Email, Topic and Message, show a visible label that names its control?
   Evidence: each control's label renders as visible text, through a Fuse field component such as
   `TextField`, `SelectField` or `TextareaField`, through `Field.Root` with `Field.Label`, or
   through a `<label>` tied to the control. In the served page, the accessibility tree names each
   control by its label. Yes when all four hold.
2. `field-kinds` Does Topic open a list of Billing, Moving and Other, and does Message take several lines of text?
   Evidence: in the served page, opening Topic shows exactly the options Billing, Moving and Other,
   and Message is a multi-line text box, such as a `textarea`, in which Enter starts a new line.
   Yes when both hold.
3. `empty-errors` When the user presses Send with every field empty, does each of the four fields show an error message of its own?
   Evidence: in the served page, press Send with nothing filled in. Yes when an error text shows at
   each of the four fields, beside or below it, and each text is tied to its field, as
   `Field.Error`, `errorMessage` or `aria-describedby` ties it. A single browser bubble on the
   first empty field is a no.
4. `data-dialog` Does the 'How we use your data' button below the form open a dialog that explains it in a sentence or two, and close again?
   Evidence: in the served page the button sits below the form. Pressing it does not submit the
   form or show its errors, and opens a modal dialog with a title and one or two sentences about
   how the data is used. Escape or a close button closes it. Yes when all of this holds.
5. `centred-column` Is the screen laid out as a centred column with space between its parts?
   Evidence: every class the source uses for the screen's layout has a matching rule in the built
   CSS under `dist/assets/`, since a class with no rule does nothing, and inline styles count as
   well. In the served page at a desktop width, the form and the button below it sit in one column
   centred in the page, with space between the fields, the Send button and the dialog button. Yes
   when both hold.
