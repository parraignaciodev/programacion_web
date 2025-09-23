# forum/forms.py
from django import forms

class ProfileEditForm(forms.Form):
    username = forms.CharField(
        min_length=4, max_length=20,
        widget=forms.TextInput(attrs={"class": "form-control", "required": True})
    )
    bio = forms.CharField(
        required=False, max_length=500,
        widget=forms.Textarea(attrs={"class": "form-control", "rows": 3, "placeholder": "Cuéntanos algo de ti (máx. 500 caracteres)"})
    )
