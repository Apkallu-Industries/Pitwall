angular.module('controlpanel.overlayToggle', []).component('overlayToggle', {
    bindings: {
        overlay: '<',
        isDisabled: '<',
        toggleOverlay: '&'
    },
    templateUrl: 'src/components/overlaytoggle/overlaytoggle.html'
});
