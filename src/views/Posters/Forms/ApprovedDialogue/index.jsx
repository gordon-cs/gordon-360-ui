import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContentText, CardHeader, Grid } from '@mui/material';
import { createPoster, editPoster } from 'services/poster';

// Moves the poster information to the database, and, depending on the timing, allows the poster
// to be displayed on the posters page.
const PosterCheck = ({
  open,
  onClose,
  posterInfo,
  tvSlidePosterInfo,
  isEditing,
  posterId,
  onSubmitSuccess,
  createSnackbar,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    if (event) event.preventDefault();
    setIsSubmitting(true);
    try {
      if (isEditing && posterId) {
        console.log('Calling editPoster with ID: ', posterId);
        // Prepare partial update data based on your UpdatePoster type
        const updatedData = {
          Title: posterInfo.Title,
          Description: posterInfo.Description,
          ImagePath: posterInfo.ImagePath,
          VisibleDate: posterInfo.VisibleDate,
          ExpirationDate: posterInfo.ExpirationDate,
          Status: 1,
        };
        console.log('Editing poster...', posterId, updatedData);
        const updatedPoster = await editPoster(posterId, updatedData);
        if (onSubmitSuccess) onSubmitSuccess(updatedPoster);
        console.log('Poster updated:', updatedPoster);
        console.log('Calling createSnackbar after submit');
        createSnackbar('Poster updated successfully', 'success');
      } else {
        console.log('Calling createPoster');
        const newPoster = posterInfo;
        console.log('Creating poster...', newPoster);
        const createdPoster = await createPoster(newPoster);
        if (onSubmitSuccess) onSubmitSuccess(createdPoster);
        if (tvSlidePosterInfo) {
          try {
            const createdTvSlide = await createPoster(tvSlidePosterInfo);
            if (onSubmitSuccess) onSubmitSuccess(createdTvSlide);
            createSnackbar('Poster and TV slide submitted for approval', 'success');
          } catch (error) {
            console.error('Error submitting TV slide:', error);
            createSnackbar('Poster submitted, but the TV slide could not be submitted.', 'error');
          }
        } else {
          createSnackbar('Poster submitted for approval', 'success');
        }
      }
      onClose();
    } catch (error) {
      console.error('Error submitting poster:', error);
      if (createSnackbar) createSnackbar('Error submitting poster', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    // Approval dialog for posters
    <Dialog open={open} onClose={onClose} aria-labelledby="form-dialog-title">
      <form onSubmit={handleSubmit}>
        <CardHeader
          title={
            <Grid container direction="row" alignItems="center">
              <Grid item xs={7} align="left">
                <DialogContentText
                  fontWeight="bold"
                  color="warning.main"
                  paddingTop={2}
                  align="left"
                >
                  Advertising and Life & Conduct Agreement
                </DialogContentText>
              </Grid>
            </Grid>
          }
          className="gc360_header"
        />
        <DialogContentText color="warning" padding={2} align="left">
          My poster complies with campus advertising and Life & Conduct policies.
        </DialogContentText>
        <DialogActions>
          <Button onClick={onClose} variant="outlined" color="error">
            No, Don't Submit
          </Button>
          <Button type="submit" variant="outlined" color="secondary" disabled={isSubmitting}>
            Yes, Submit
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default PosterCheck;
