// cypress/e2e/escrow-checkout.cy.ts
//
// E2E: escrow checkout on the delivery details page.
// Page -> EscrowActions (component) -> useEscrowActions (hook) ->
// escrowActionsService (service) -> GET/POST /escrows/:shipmentId[/lock|/release].
// Backend responses are served from cypress/fixtures/escrow-checkout.

const FIXTURES = 'escrow-checkout';

const escrowSection = () => cy.contains('h2', 'Escrow payment').closest('section');

describe('E2E: Escrow checkout (lock and release)', () => {
  beforeEach(() => {
    cy.fixture(`${FIXTURES}/delivery.json`).as('delivery');
    cy.fixture(`${FIXTURES}/wallet.json`).as('wallet');
  });

  beforeEach(function () {
    const shipmentId: string = this.delivery.id;

    cy.intercept('GET', `**/deliveries/${shipmentId}`, { fixture: `${FIXTURES}/delivery.json` }).as(
      'getDelivery',
    );
    cy.intercept('GET', `**/escrows/${shipmentId}`, { fixture: `${FIXTURES}/escrow-pending.json` }).as(
      'getEscrow',
    );
    cy.intercept('POST', `**/escrows/${shipmentId}/lock`, {
      fixture: `${FIXTURES}/escrow-locked.json`,
    }).as('lockEscrow');
    cy.intercept('POST', `**/escrows/${shipmentId}/release`, {
      fixture: `${FIXTURES}/escrow-released.json`,
    }).as('releaseEscrow');

    const wallet = this.wallet;
    cy.visit(`/deliveries/${shipmentId}`, {
      onBeforeLoad(win) {
        win.localStorage.setItem('authToken', 'e2e-shipper-session-token');
        win.localStorage.setItem('onboarding_tour_v1', JSON.stringify({ completed: true, stepIndex: 0 }));

        // Mock Freighter wallet, the shape freighterService reads from window.freighter
        Object.defineProperty(win, 'freighter', {
          configurable: true,
          value: {
            isConnected: cy.stub().resolves({ isConnected: true }),
            isAllowed: cy.stub().resolves(true),
            setAllowed: cy.stub().resolves(true),
            getPublicKey: cy.stub().resolves(wallet.publicKey),
            signTransaction: cy.stub().resolves(wallet.signedTransaction),
          },
        });
      },
    });
  });

  it('locks and releases the escrow from a mock wallet session and ends in the released state', function () {
    cy.wait(['@getDelivery', '@getEscrow']);
    cy.contains('h2', 'Escrow payment').should('be.visible');
    cy.contains('strong', 'Pending').should('be.visible');

    // Lock funds
    cy.contains('button', /lock funds/i).should('be.enabled').click();
    cy.wait('@lockEscrow').its('response.statusCode').should('eq', 200);
    cy.contains('strong', 'Locked').should('be.visible');

    // Release funds from the connected mock wallet session
    cy.window().its('freighter').should('exist');
    cy.contains('button', /release funds/i).should('be.enabled').click();
    cy.wait('@releaseEscrow').its('response.statusCode').should('eq', 200);

    // Final status comes from the backend's release response
    cy.contains('strong', /^released$/i).should('be.visible');
    cy.contains(/payment complete/i).should('be.visible');
    cy.contains('button', /lock funds|release funds/i).should('not.exist');
    escrowSection().find('[role="alert"]').should('not.exist');
  });

  it('restores the locked status when the release request fails', function () {
    cy.intercept('POST', `**/escrows/${this.delivery.id}/release`, {
      statusCode: 500,
      fixture: `${FIXTURES}/escrow-release-error.json`,
    }).as('releaseEscrowFailed');

    cy.wait(['@getDelivery', '@getEscrow']);
    cy.contains('button', /lock funds/i).click();
    cy.wait('@lockEscrow');
    cy.contains('strong', 'Locked').should('be.visible');

    cy.contains('button', /release funds/i).click();
    cy.wait('@releaseEscrowFailed');

    escrowSection().find('[role="alert"]').should('contain.text', 'previous escrow status has been restored');
    cy.contains('strong', 'Locked').should('be.visible');
  });
});
