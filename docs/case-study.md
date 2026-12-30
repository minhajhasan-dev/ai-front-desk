# Draft case study: a front desk that does not guess

Concept project. Publish after the live model has passed the test questions.

## The problem

A dog groomer answers the same questions all day, often with wet hands. A chat assistant could help, but one that invents a price or an opening time is worse than none.

## What was built

A chat that answers from the owner's own information and shows which part it used. Unknown questions become messages in an inbox. The owner edits prices, hours and notes, and the next answer follows. One line of code adds it to an existing website.

## One hard decision

Instructions alone do not guarantee a model stays within the facts. So the model returns a structured reply with its sources, and the server checks the figures against them before the customer sees anything. A failed check is shown as "I don't know". The cost is that a correct answer can occasionally be withheld. For a price, that is the better mistake.

## What is provisional

The check covers numbers and citations, not meaning. There is no owner sign-in. Tidewell is invented.
